import {strict as assert} from "node:assert";
import {readFile,readdir} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import pg from "pg";

const connection=process.env.AHO_TEST_DATABASE_URL;
if (!connection) throw new Error("Set AHO_TEST_DATABASE_URL to a dedicated, empty local database.");
const url=new URL(connection);
if (!["localhost","127.0.0.1"].includes(url.hostname) || !/^\/aho_havens_test(?:_[a-z0-9]+)?$/.test(url.pathname)) {
  throw new Error("The concurrency test requires a loopback database named aho_havens_test or with an isolated test suffix.");
}
const pool=new pg.Pool({connectionString:connection,max:6});
try {
  const {rows}=await pool.query("select to_regclass('public.organisations') value");
  if (rows[0].value) throw new Error("The concurrency test database must be empty.");
  await pool.query("do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if; end $$;");
  await pool.query("create schema auth; create table auth.users(id uuid primary key default gen_random_uuid()); create function auth.uid() returns uuid language sql as $$ select null::uuid $$;");
  for (const file of (await readdir("supabase/migrations")).sort()) {
    await pool.query(await readFile("supabase/migrations/"+file,"utf8"));
  }
  const owner=(await pool.query("insert into auth.users default values returning id")).rows[0].id;
  const property=(await pool.query("select id from properties")).rows[0].id;
  const house=(await pool.query("select id from houses order by slug limit 1")).rows[0].id;
  await pool.query("update properties set published=true,booking_enabled=true,launch_approved_by=$2,launch_approved_at=now(),gst_bps=0,advance_bps=2500,legal_name='Fixture',legal_address='Fixture',contact_email='fixture@example.test',latitude=0,longitude=0 where id=$1",[property,owner]);
  await pool.query("update houses set published=true,whole_booking=true,room_booking=true,name='Test house',capacity=4,rate_paise=100000 where id=$1",[house]);
  const bedrooms=[];
  for (let i=0;i<2;i++) bedrooms.push((await pool.query("insert into bedrooms(property_id,house_id,internal_name,name,slug,capacity,rate_paise,published) values($1,$2,$3,$3,$3,2,60000,true) returning id",[property,house,"fixture-"+i])).rows[0].id);
  const policies=["terms","privacy","cancellation","refunds","check-in","payment","house-rules","pets"];
  const snapshot=Object.fromEntries(policies.map(slug=>[slug,{title:slug,body:"Fixture policy",revision:1}]));
  for (const slug of policies) await pool.query("insert into cms_entries(property_id,slug,title,body,published) values($1,$2,$2,'Fixture policy',true)",[property,slug]);

  function direct(unit,kind,day,code=null,amount=kind==="house"?100000:60000) {
    return pool.query("select create_discounted_booking($1,current_date+$2::int,current_date+($2::int+1),$3,2,0,0,'Fixture',$4,null,$5,false,$6,$7,$8) id",
      [property,day,JSON.stringify([{kind,id:unit}]),"fixture+"+randomUUID()+"@example.test",randomUUID().replaceAll("-","").repeat(2),amount,snapshot,code]);
  }
  async function race(label,attempts,reason) {
    const outcomes=await Promise.allSettled(attempts);
    const winners=outcomes.filter(result=>result.status==="fulfilled");
    assert.equal(winners.length,1,JSON.stringify(outcomes));
    assert.match(outcomes.find(result=>result.status==="rejected").reason.message,reason);
    console.log("PASS",label);
    return winners[0].value.rows[0];
  }
  await race("simultaneous bedroom bookings",[direct(bedrooms[0],"bedroom",10),direct(bedrooms[0],"bedroom",10)],/unavailable|exclusion/i);
  await race("simultaneous bedroom and entire-house bookings",[direct(bedrooms[0],"bedroom",11),direct(house,"house",11)],/unavailable|exclusion/i);
  await race("simultaneous entire-house bookings",[direct(house,"house",12),direct(house,"house",12)],/unavailable|exclusion/i);
  await race("OTA allocation during direct booking",[direct(house,"house",13),pool.query("select allocate_external($1,$2,'bedroom',current_date+13,current_date+14,'ota','Fixture',null,'OTA-TEST') id",[property,bedrooms[0]])],/unavailable|exclusion/i);
  await pool.query("insert into coupons(property_id,code,amount,kind,active,eligible_stay,max_uses) values($1,'TEST',1000,'fixed',true,daterange(current_date+15,current_date+18),1)",[property]);
  const booking=await race("simultaneous final coupon redemption",[direct(bedrooms[0],"bedroom",15,"TEST",59000),direct(bedrooms[1],"bedroom",15,"TEST",59000)],/limit/i);
  await pool.query("select start_payment($1,'advance')",[booking.id]);
  await pool.query("update payments set gateway_order_id='order_fixture',state='open' where reservation_id=$1",[booking.id]);
  const events=await Promise.all([1,2].map(()=>pool.query("select capture_payment('evt_fixture','order_fixture','pay_fixture',59000,'INR') state")));
  assert.deepEqual(events.map(event=>event.rows[0].state).sort(),["captured","duplicate"]);
  const receipts=await pool.query("select count(*)::int count from issued_documents where reservation_id=$1",[booking.id]);
  assert.equal(receipts.rows[0].count,1);
  console.log("PASS simultaneous duplicate webhooks and receipt issuance");
  const stock=(await pool.query("insert into stock_items(property_id,sku,name,unit,quantity) values($1,'fixture','Fixture','unit',3) returning id",[property])).rows[0].id;
  await race("simultaneous stock deductions",Array.from({length:2},()=>pool.query("select move_stock($1,$2,-2,'Fixture',$3,$4)",[property,stock,owner,randomUUID()])),/check constraint/i);
  await pool.query("insert into loyalty_programs(property_id,active,earn_bps,reward_points,reward_paise) values($1,true,10000,100,2000)",[property]);
  await pool.query("select enroll_loyalty($1,$2,null)",[property,owner]);
  await pool.query("insert into loyalty_ledger(property_id,user_id,delta,reason) values($1,$2,100,'adjustment')",[property,owner]);
  await race("simultaneous loyalty redemption",Array.from({length:2},()=>pool.query("select redeem_loyalty($1,$2,$3)",[property,owner,randomUUID()])),/too low/i);
  console.log("Eight multi-connection PostgreSQL scenarios passed.");
} finally {
  await pool.end();
}
