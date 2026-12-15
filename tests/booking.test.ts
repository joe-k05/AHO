import {PGlite} from "@electric-sql/pglite";
import {btree_gist} from "@electric-sql/pglite/contrib/btree_gist";
import {readFile,readdir} from "node:fs/promises";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {money,parseUnits,searchInput} from "../src/lib/stay";

let database:PGlite;
let property:string,house:string,room:string,owner:string;
const policies=["terms","privacy","cancellation","refunds","check-in","payment","house-rules","pets"];
const policySnapshot=Object.fromEntries(policies.map(slug=>[slug,{title:slug,body:"Fixture policy",revision:1}]));
const dates=["2090-02-01","2090-02-02","2090-02-03","2090-02-04","2090-02-05","2090-02-06","2090-02-07","2090-02-08","2090-02-09","2090-02-10"];
const fixture={room:"10000000-0000-4000-8000-000000000001",second:"10000000-0000-4000-8000-000000000002"};
const element=(kind:string,id:string)=>JSON.stringify([{kind,id}]);

beforeAll(async ()=>{
  database=await PGlite.create({extensions:{btree_gist}});
  await database.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key default gen_random_uuid()); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated;");
  for (const filename of (await readdir("supabase/migrations")).sort()) await database.exec(await readFile("supabase/migrations/"+filename,"utf8"));
  owner=(await database.query<{id:string}>("insert into auth.users default values returning id")).rows[0].id;
  property=(await database.query<{id:string}>("select id from properties")).rows[0].id;
  house=(await database.query<{id:string}>("select id from houses where slug='house-1'")).rows[0].id;
});
afterAll(async()=>{await database?.close();});

describe("Booking and operations database",()=>{
  it("migrates with one unpublished property, seven draft houses and no invented bedroom records",async()=>{
    const {rows}=await database.query("select (select count(*)::int from properties where not published) properties,(select count(*)::int from houses where not published) houses,(select count(*)::int from bedrooms) rooms");
    expect(rows[0]).toEqual({properties:1,houses:7,rooms:0});
    await expect(database.query("select launch_booking($1,$2,16,true)",[property,owner])).rejects.toThrow("Launch requirements");
  });
  it("keeps fixtures isolated and calculates deterministic nightly rates and tax",async()=>{
    await database.query("update properties set published=true,booking_enabled=true,launch_approved_by=$2,launch_approved_at=now(),gst_bps=1200,advance_bps=2500,legal_name='Fixture',legal_address='Fixture',contact_email='fixture@example.test',latitude=0,longitude=0 where id=$1",[property,owner]);
    await database.query("update houses set name='Test house',capacity=4,rate_paise=100000,published=true,whole_booking=true,room_booking=true where id=$1",[house]);
    for (const [i,id] of Object.values(fixture).entries()) await database.query("insert into bedrooms(id,property_id,house_id,internal_name,name,slug,capacity,rate_paise,published) values($1,$2,$3,$4,$4,$4,2,60000,true)",[id,property,house,"fixture-"+i]);
    for (const slug of policies) await database.query("insert into cms_entries(property_id,slug,title,body,published) values($1,$2,$2,'Fixture policy',true)",[property,slug]);
    await database.query("insert into rate_rules(property_id,house_id,label,dates,priority,nightly_paise) values($1,$2,'Fixture rate',daterange((now()+interval '6 months')::date,(now()+interval '6 months')::date+1),10,110000)",[property,house]);
    room=fixture.room;
    const {rows}=await database.query<{value:{subtotal:number;tax:number;total:number;advance:number}}>("select quote_stay($1,(now()+interval '6 months')::date,(now()+interval '6 months')::date+2,$2,2,0,0) value",[property,element("house",house)]);
    expect(rows[0].value).toMatchObject({subtotal:210000,tax:25200,total:235200,advance:58800});
  });
  it("enforces half-open allocations and house-vs-bedroom conflicts with exclusion constraints",async()=>{
    const args=(unit:string,kind:string,day:number)=>[property,unit,kind,dates[day],dates[day+1],"maintenance","Fixture",owner];
    const allocation="select allocate_external($1,$2,$3,$4,$5,$6,$7,$8)";
    await database.query(allocation,args(room,"bedroom",0));
    await expect(database.query(allocation,args(house,"house",0))).rejects.toMatchObject({code:"23P01"});
    await database.query(allocation,args(house,"house",1));
    await expect(database.query(allocation,args(house,"house",1))).rejects.toMatchObject({code:"23P01"});
    await expect(database.query(allocation,args(fixture.second,"bedroom",1))).rejects.toMatchObject({code:"23P01"});
    await database.query(allocation,args(fixture.second,"bedroom",2));
  });
  it("rejects client price tampering, confirms only a captured advance, and deduplicates callbacks",async()=>{
    const sql="select create_booking($1,current_date+10,current_date+11,$2,2,0,0,'Fixture','fixture@example.test',$3,$4,true,$5,$6) booking";
    const args=[property,element("bedroom",room),owner,"a".repeat(64),67200,JSON.stringify(policySnapshot)];
    await expect(database.query(sql,[...args.slice(0,4),100,args[5]])).rejects.toThrow("Price");
    const booking=(await database.query<{booking:string}>(sql,args)).rows[0].booking;
    await database.query("select start_payment($1,'advance')",[booking]);
    await database.query("update payments set gateway_order_id='order_one',state='open' where reservation_id=$1",[booking]);
    const capture="select capture_payment($1,'order_one','pay_one',16800,'INR') result";
    expect((await database.query(capture,["event_one"])).rows[0]).toEqual({result:"captured"});
    expect((await database.query(capture,["event_one"])).rows[0]).toEqual({result:"duplicate"});
    expect((await database.query(capture,["event_two"])).rows[0]).toEqual({result:"duplicate"});
    const {rows}=await database.query("select status,total_paise,due_now_paise from reservations where id=$1",[booking]);
    expect(rows[0]).toEqual({status:"confirmed",total_paise:67200,due_now_paise:16800});
  });
  it("records a late capture for review and releases its inventory without confirming the reservation",async()=>{
    const {rows}=await database.query<{booking:string}>("select create_booking($1,current_date+20,current_date+21,$2,2,0,0,'Fixture','fixture@example.test',null,$3,false,67200,$4) booking",
      [property,element("bedroom",room),"b".repeat(64),JSON.stringify(policySnapshot)]);
    const booking=rows[0].booking;
    await database.query("select start_payment($1,'advance')",[booking]);
    await database.query("update payments set gateway_order_id='order_late', state='open' where reservation_id=$1",[booking]);
    await database.query("update reservations set expires_at=now()-interval '1 minute' where id=$1",[booking]);
    const result=await database.query("select capture_payment('late','order_late','pay_late',67200,'INR') result");
    expect(result.rows[0]).toEqual({result:"review"});
    expect((await database.query("select status,(select active from inventory_allocations where reservation_id=$1) active from reservations where id=$1",[booking])).rows[0]).toEqual({status:"expired",active:false});
    expect((await database.query("select count(*)::int n from payment_exceptions")).rows[0]).toEqual({n:1});
  });
  it("checks the exact due amount and rolls back a changed advance",async()=>{
    const sql="select create_reviewed_booking($1,current_date+30,current_date+31,$2,2,0,0,'Fixture','fixture@example.test',null,$3,true,67200,100,$4,null)";
    await expect(database.query(sql,[property,element("bedroom",room),"c".repeat(64),JSON.stringify(policySnapshot)])).rejects.toThrow("amount payable");
    expect((await database.query("select count(*)::int n from reservations where access_hash=$1",["c".repeat(64)])).rows[0]).toEqual({n:0});
  });
  it("creates an immutable receipt and processes exactly one approved partial refund",async()=>{
    const {rows:[booking]}=await database.query<{id:string}>("select id from reservations where status='confirmed' and user_id=$1",[owner]);
    const {rows:[receipt]}=await database.query<{number:number}>("select number from issued_documents where reservation_id=$1",[booking.id]);
    await expect(database.query("update issued_documents set snapshot='{}' where number=$1",[receipt.number])).rejects.toThrow("cannot be amended");
    const operation="a4000000-0000-4000-8000-000000000001";
    const args=[property,booking.id,"pay_one",10000,"Fixture",owner,operation];
    await database.query("select reserve_refund($1,$2,$3,$4,$5,$6,$7)",args);
    await database.query("select reserve_refund($1,$2,$3,$4,$5,$6,$7)",args);
    await expect(database.query("select reserve_refund($1,$2,$3,$4,$5,$6,$7)",[...args.slice(0,6),"a4000000-0000-4000-8000-000000000002"])).rejects.toThrow("exceeds");
    await database.query("select settle_refund($1,'refund_fixture','pay_one',10000,'INR','processed')",[operation]);
    const credit=await database.query("select issue_refund_record($1,$2,$3) number",[property,operation,owner]);
    expect((await database.query("select issue_refund_record($1,$2,$3) number",[property,operation,owner])).rows).toEqual(credit.rows);
  });
  it("imports authorised OTA events idempotently and ignores a previously cancelled booking",async()=>{
    const {rows:[channel]}=await database.query<{id:string}>("insert into ota_channels(property_id,name,active) values($1,'Fixture',true) returning id",[property]);
    await database.query("insert into ota_mappings(channel_id,property_id,external_room,bedroom_id) values($1,$2,'OTA-ROOM',$3)",[channel.id,property,room]);
    const reserve="select import_ota_event($1,$2,$3,'reserve','OTA-ROOM',current_date+40,current_date+41,'Fixture') state";
    const cancel="select import_ota_event($1,$2,$3,'cancel',null,null,null,null) state";
    expect((await database.query(reserve,[channel.id,"evt1","a"])).rows[0]).toEqual({state:"processed"});
    expect((await database.query(reserve,[channel.id,"evt1","a"])).rows[0]).toEqual({state:"duplicate"});
    expect((await database.query(reserve,[channel.id,"evt2","b"])).rows[0]).toEqual({state:"conflict"});
    expect((await database.query(cancel,[channel.id,"evt3","a"])).rows[0]).toEqual({state:"processed"});
    expect((await database.query(reserve,[channel.id,"evt2","b"])).rows[0]).toEqual({state:"processed"});
    expect((await database.query(cancel,[channel.id,"evt4","c"])).rows[0]).toEqual({state:"processed"});
    expect((await database.query(reserve,[channel.id,"evt5","c"])).rows[0]).toEqual({state:"ignored"});
  });
  it("limits authenticated access to their reservations and denies access to the quote RPC",async()=>{
    await database.exec("set role authenticated");
    try {
      expect((await database.query("select count(*)::int n from reservations")).rows[0]).toEqual({n:0});
      await database.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
      expect((await database.query("select count(*)::int n from reservations")).rows[0]).toEqual({n:1});
      await expect(database.query("select quote_stay(null,null,null,null,1,0,0)")).rejects.toMatchObject({code:"42501"});
      await expect(database.query("select guest_email from reservations")).rejects.toMatchObject({code:"42501"});
    } finally { await database.exec("reset role"); }
  });
  it("records an idempotent stock movement and rolls back a negative stock transaction",async()=>{
    const {rows}=await database.query<{id:string}>("insert into stock_items(property_id,sku,name,unit) values($1,'fixture','Fixture','units') returning id",[property]);
    const id=rows[0].id, key="a1000000-0000-4000-8000-000000000002";
    const sql="select move_stock($1,$2,$3,'Fixture', $4,$5)";
    await database.query(sql,[property,id,3,owner,key]);
    await database.query(sql,[property,id,3,owner,key]);
    await expect(database.query(sql,[property,id,-4,owner,"a1000000-0000-4000-8000-000000000003"])).rejects.toMatchObject({code:"23514"});
    expect((await database.query("select quantity::int from stock_items where id=$1",[id])).rows[0]).toEqual({quantity:3});
  });
});
describe("Booking web input",()=>{
  it("validates actual dates and stay order",()=>{
    const base={property:fixture.room,arrival:"2090-03-01",departure:"2090-03-02",adults:"2"};
    expect(searchInput.safeParse(base).success).toBe(true);
    expect(searchInput.safeParse({...base,departure:"2090-02-30"}).success).toBe(false);
    expect(searchInput.safeParse({...base,arrival:base.departure}).success).toBe(false);
  });
  it("preserves selections and formats minor units",()=>{
    expect(parseUnits(["bedroom:"+fixture.room])).toEqual([{id:fixture.room,kind:"bedroom"}]);
    expect(money(19265)).toBe("₹192.65");
  });
});
