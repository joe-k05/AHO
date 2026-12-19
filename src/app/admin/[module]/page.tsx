import Link from "next/link";
import type {ReactNode} from "react";
import {randomUUID} from "node:crypto";
import {notFound} from "next/navigation";
import {Page,Empty} from "@/components/site";
import {db,staff} from "@/lib/db";
import {uuid,money} from "@/lib/stay";
import {policySlugs} from "@/lib/public";
import {DocumentForm} from "../document";
import {RefundForm} from "../refund";
import {AdminNav} from "../nav";
import {AdminForm} from "../editor";
import {screens} from "../registry";

type Row=Record<string,unknown>;
const str=(value:unknown)=>String(value ?? "");
const words=(value:unknown)=>str(value).replaceAll("_"," ");
function Item({title,children}:{title:string;children:ReactNode}) {
  return <details className="panel admin-item"><summary>{title}</summary>{children}</details>;
}
function SelectRows({name,label,rows,optional=false}:{name:string;label:string;rows:{id:string;label:string}[];optional?:boolean}) {
  return <label>{label}<select name={name} required={!optional}><option value="">{optional?"None / property-wide":"Select an option"}</option>
    {rows.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>;
}
function Table({columns,rows}:{columns:string[];rows:ReactNode[][]}) {
  if (!rows.length) return <Empty>No records.</Empty>;
  return <div className="table-wrap"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
    <tbody>{rows.map((cells,index)=><tr key={index}>{cells.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

export default async function Management({params,searchParams}:{params:Promise<{module:string}>;searchParams:Promise<Record<string,string>>}) {
  const [{module},query]=await Promise.all([params,searchParams]);
  if (!Object.hasOwn(screens,module)) notFound();
  const screen=screens[module];
  const {assignments}=await staff(uuid.safeParse(query.property).data,screen.roles);
  const assignment=assignments[0], property=assignment.property_id;
  const client=db();
  async function list(table:string,fields="*",order="id",limit=100):Promise<Row[]> {
    const {data,error}=await client.from(table).select(fields).eq("property_id",property).order(order,{ascending:false}).limit(limit);
    if (error) throw new Error("Could not load "+table);
    return (data || []) as unknown as Row[];
  }
  const inventory=async ()=>{
    const [houses,bedrooms]=await Promise.all([list("houses","*","internal_name"),list("bedrooms","*","internal_name")]);
    const options=[
      ...houses.map(h=>({id:"house:"+h.id,label:"House · "+str(h.name||h.internal_name)})),
      ...bedrooms.map(b=>({id:"bedroom:"+b.id,label:"Bedroom · "+str(b.name||b.internal_name)+" ("+str(houses.find(h=>h.id===b.house_id)?.internal_name)+")"}))
    ];
    return {houses,bedrooms,options};
  };
  const output=await (async()=>{
    switch(module) {
      case "setup": {
        const {data:profile,error}=await client.from("properties").select("*").eq("id",property).single();
        if (error) return <Empty>Property unavailable.</Empty>;
        const {data:brand}=await client.from("brand_settings").select("*").eq("organisation_id",profile.organisation_id).maybeSingle();
        const [{bedrooms:rooms,options},facilities]=await Promise.all([inventory(),
          list("amenity_locations","*, amenities(*)")]);
        return <><AdminForm property={property} command="property" initial={profile}/>
          {assignment.role==="owner" && <>
            <AdminForm property={property} command="launch" initial={{count:rooms.length,enabled:profile.booking_enabled}}/>
            <AdminForm property={property} command="brand" initial={brand || {forest:"#243D30",ivory:"#F5F0E6"}}/>
            <AdminForm property={property} command="property_new"/>
          </>}
          <h2>Amenities</h2>
          {facilities.map(item=>{
            const meta=item.amenities as Row;
            const unit=item.house_id?"house:"+item.house_id:item.bedroom_id?"bedroom:"+item.bedroom_id:null;
            const scope=unit ? options.find(option=>option.id===unit)?.label : "Property";
            return <Item title={str(meta.name)+" · "+(scope||"Accommodation")} key={str(item.id)}>
              <AdminForm property={property} command="amenity_visibility" initial={{...item,...meta}} fixed={{id:str(item.id),amenity_id:str(meta.id)}}/>
            </Item>;
          })}
          <AdminForm property={property} command="amenity"/>
          {!!options.length && !!facilities.length && <AdminForm property={property} command="amenity_scope">
            <SelectRows name="amenity_id" label="Amenity" rows={Array.from(new Map(facilities.map(item=>{
              const amenity=item.amenities as Row;
              return [str(amenity.id),{id:str(amenity.id),label:str(amenity.name)}] as const;
            })).values())}/>
            <SelectRows name="unit" label="House or bedroom" rows={options}/>
          </AdminForm>}
        </>;
      }
      case "accommodation": {
        const {houses,bedrooms}=await inventory();
        return <><p className="status">{houses.length} houses · {bedrooms.length} bedrooms configured</p>
          {houses.map(house=><Item key={str(house.id)} title={str(house.name||house.internal_name)+" · "+(house.published?"Published":"Draft")}>
            <AdminForm property={property} command="house" initial={house} fixed={{id:str(house.id)}}/>
            {bedrooms.filter(room=>room.house_id===house.id).map(room=><Item title={str(room.name||room.internal_name)} key={str(room.id)}>
              <AdminForm property={property} command="bedroom" initial={room} fixed={{id:str(room.id),house_id:str(house.id)}}/>
            </Item>)}
            <Item title="Add a bedroom"><AdminForm property={property} command="bedroom" fixed={{house_id:str(house.id)}}/></Item>
          </Item>)}
          <Item title="Add a house"><AdminForm property={property} command="house"/></Item>
        </>;
      }
      case "content": {
        const entries=await list("cms_entries","*","updated_at");
        return <><p className="status">Page slugs include home, home-hero, about, experiences, dining, events, offers, amenities, gallery, contact, faq, and {policySlugs.join(", ")}.</p>
          {entries.map(row=><Item key={str(row.slug)+str(row.locale)} title={str(row.title)+" · "+row.locale+" · revision "+row.revision}>
            <Link href={"/admin/content-preview/"+row.slug+"?property="+property+"&locale="+row.locale}>Preview content</Link>
            <AdminForm property={property} command="cms" initial={row}/>
          </Item>)}<Item title="Create a page or translation"><AdminForm property={property} command="cms"/></Item></>;
      }
      case "reservations": {
        const [{options},rows]=await Promise.all([inventory(),list("reservations","id,source,stay,status,guest_name,total_paise","created_at")]);
        return <><Item title="Allocate rooms or a house"><AdminForm property={property} command="block"><SelectRows name="unit" label="Accommodation" rows={options}/></AdminForm></Item>
          {rows.map(row=><Item key={str(row.id)} title={str(row.guest_name)+" · "+str(row.stay)+" · "+words(row.status)}>
            <p>Source {words(row.source)} · {money(Number(row.total_paise))} · <code>{str(row.id)}</code></p>
            {["held","awaiting_payment","confirmed","checked_in"].includes(str(row.status)) && <AdminForm command="reservation" fixed={{id:str(row.id)}} property={property}/>}
          </Item>)}</>;
      }
      case "rates": {
        const [{options},rates]=await Promise.all([inventory(),list("rate_rules","*","priority")]);
        return <><AdminForm property={property} command="rate"><SelectRows name="unit" label="Rate target" rows={options} optional/></AdminForm>
          <Table columns={["Rule","Dates","Priority","Nightly rate"]} rows={rates.map(rate=>[str(rate.label),str(rate.dates),str(rate.priority),money(Number(rate.nightly_paise))])}/></>;
      }
      case "payments": {
        const [payments,exceptions,refunds]=await Promise.all([
          client.from("payments").select("id,kind,state,amount_paise,reservation_id,gateway_order_id,gateway_payment_id,reservations!inner(property_id)").eq("reservations.property_id",property).order("created_at",{ascending:false}).limit(100),
          client.from("payment_exceptions").select("reason,reservation_id,gateway_payment_id,amount_paise,resolution,reservations!inner(property_id)").eq("reservations.property_id",property).order("created_at",{ascending:false}).limit(100),
          client.from("refunds").select("*,reservations!inner(property_id)").eq("reservations.property_id",property).order("created_at",{ascending:false}).limit(100)
        ]);
        if (payments.error || exceptions.error || refunds.error) return <Empty>Payment records are unavailable.</Empty>;
        const financial=assignment.role==="owner" || assignment.role==="accountant";
        return <>{payments.data.map(p=><Item title={p.kind+" · "+p.state+" · "+money(p.amount_paise)} key={p.id}>
          <p>{p.gateway_order_id || "Order pending"} {p.gateway_payment_id}</p>
          {financial && p.gateway_payment_id && p.state==="captured" && <><RefundForm property={property} booking={p.reservation_id} payment={p.gateway_payment_id} operation={randomUUID()}/><DocumentForm property={property} id={p.reservation_id}/></>}
        </Item>)}
        <h2>Reconciliation queue</h2>{exceptions.data.map(item=><Item title={item.reason+" · "+money(item.amount_paise)} key={item.gateway_payment_id}>
          <p>{item.gateway_payment_id} · {item.resolution||"Open"}</p>
          {financial && !item.resolution && <RefundForm property={property} booking={item.reservation_id} payment={item.gateway_payment_id} operation={randomUUID()}/>}
        </Item>)}
        <h2>Refunds</h2>{refunds.data.map(item=><Item title={item.state+" · "+money(item.amount_paise)} key={item.id}>
          <p>{item.gateway_refund_id || "Gateway reference pending"} · {item.reason}</p>
          {financial && item.state==="processed" && <DocumentForm property={property} id={item.id} refund/>}
          {financial && ["pending","submitting"].includes(item.state) && <RefundForm property={property} booking={item.reservation_id} payment={item.gateway_payment_id} operation={item.id} amount={item.amount_paise} reason={item.reason}/>}
        </Item>)}</>;
      }
      case "enquiries": {
        const rows=await list("enquiries","*,event_quotes(*)","created_at");
        const linked=rows.filter(row=>row.guest_user_id).map(row=>str(row.id));
        const replies=linked.length?await client.from("enquiry_replies").select("id,enquiry_id,body,created_at")
          .eq("property_id",property).in("enquiry_id",linked).order("created_at",{ascending:false}).limit(200):null;
        return rows.length ? rows.map(row=><Item key={str(row.id)} title={str(row.kind)+" · "+str(row.name)+" · "+str(row.state)}>
          <p>{str(row.email)}</p><p className="prose">{str(row.message)}</p>
          {row.event_date != null && <p>{str(row.event_date)} · {str(row.guest_count)} guests</p>}
          <AdminForm property={property} command="enquiry" fixed={{id:str(row.id)}} initial={{state:row.state}}/>
          {replies?.data?.filter(reply=>reply.enquiry_id===row.id).map(reply=><blockquote key={reply.id}><p className="prose">{reply.body}</p><time dateTime={reply.created_at}>{reply.created_at.slice(0,10)}</time></blockquote>)}
          {Boolean(row.guest_user_id) && <AdminForm property={property} command="enquiry_reply" fixed={{id:str(row.id)}}/>}
          {row.kind==="event" && row.state!=="closed" && <AdminForm property={property} command="quote" fixed={{id:str(row.id)}}/>}
          {(row.event_quotes as Row[])?.map(quote=><div className="panel" key={str(quote.id)}>
            <p>Revision {str(quote.version)} · {money(Number(quote.total_paise))}</p>
            <ul>{(quote.items as {description:string;amount:number}[]).map((item,index)=><li key={index}>{item.description} · {money(item.amount)}</li>)}</ul>
          </div>)}
        </Item>) : <Empty>No enquiries.</Empty>;
      }
      case "tasks": {
        const [rows,rooms,people]=await Promise.all([list("operational_tasks","*","updated_at"),list("bedrooms","id,internal_name,name"),list("staff_assignments","user_id,role,active","user_id")]);
        return <><AdminForm property={property} command="task">
          <SelectRows name="bedroom_id" label="Bedroom" rows={rooms.map(room=>({id:str(room.id),label:str(room.name||room.internal_name)}))} optional/>
          <SelectRows name="assigned_to" label="Assigned staff member" rows={people.filter(person=>person.active).map(person=>({id:str(person.user_id),label:words(person.role)+" · "+str(person.user_id)}))} optional/>
        </AdminForm>
          {rows.map(row=><Item key={str(row.id)} title={str(row.title)+" · "+words(row.state)}><p>{str(row.details)}</p>
            <p>{str(row.priority)} · {str(row.due_on||"No due date")}</p><AdminForm property={property} command="task_status" fixed={{id:str(row.id)}} initial={row}/>
          </Item>)}</>;
      }
      case "stock": {
        const [items,moves]=await Promise.all([list("stock_items","*","sku"),list("stock_movements","*,stock_items(name)","created_at")]);
        return <><AdminForm property={property} command="stock"/>{items.map(row=><Item key={str(row.id)} title={str(row.name)+" · "+row.quantity+" "+row.unit}>
          <p>Reorder level {str(row.reorder_level)}</p><AdminForm property={property} command="movement" fixed={{id:str(row.id),operation:randomUUID()}}/>
        </Item>)}<h2>Movement history</h2><Table columns={["Item","Quantity change","Reason","Recorded"]} rows={moves.map(row=>
          [str((row.stock_items as Row).name),str(row.delta),str(row.reason),str(row.created_at).slice(0,10)])}/></>;
      }
      case "expenses": {
        const rows=await list("expenses","*","incurred_on");
        return <><AdminForm property={property} command="expense"/>
          {rows.map(row=><Item key={str(row.id)} title={str(row.incurred_on)+" · "+str(row.category)+" · "+money(Number(row.amount_paise))+" · "+row.status}>
            <p>{str(row.supplier)} {str(row.notes)}</p>
            {row.status==="pending" && <AdminForm property={property} command="expense_status" fixed={{id:str(row.id)}}/>}
          </Item>)}</>;
      }
      case "services": {
        const rows=await list("guest_requests","*","created_at");
        return rows.length ? rows.map(row=><Item key={str(row.id)} title={words(row.kind)+" · "+words(row.state)}>
          <p>{str(row.note)}</p><p>Reservation <code>{str(row.reservation_id)}</code></p>
          <AdminForm property={property} command="request" fixed={{id:str(row.id)}} initial={row}/>
        </Item>) : <Empty>No requests.</Empty>;
      }
      case "food": {
        const [menu,orders]=await Promise.all([list("menu_items","*","name"),list("food_orders","*","created_at")]);
        return <><Item title="Add menu item"><AdminForm property={property} command="menu"/></Item>
          {menu.map(row=><Item key={str(row.id)} title={str(row.name)+" · "+(row.available?"Available":"Unavailable")}>
            <AdminForm property={property} command="menu" fixed={{id:str(row.id)}} initial={row}/>
          </Item>)}
          <h2>Orders</h2>{orders.map(row=><Item key={str(row.id)} title={str(row.quantity)+" × "+row.item_name+" · "+words(row.state)}>
            <p>{str(row.note)} · {money(Number(row.subtotal_paise))}</p><AdminForm property={property} command="order" fixed={{id:str(row.id)}} initial={row}/>
          </Item>)}</>;
      }
      case "reviews": {
        const rows=await list("reviews","*","created_at");
        return rows.length ? rows.map(row=><Item key={str(row.id)} title={str(row.rating)+" of 5 · "+row.moderation}>
          <p>{str(row.body)}</p><AdminForm property={property} command="review" fixed={{id:str(row.id)}} initial={row}/>
        </Item>) : <Empty>No verified reviews.</Empty>;
      }
      case "coupons": {
        const coupons=await list("coupons","*","code");
        return <><AdminForm property={property} command="coupon"/>
          {coupons.map(row=>{
            const [from,to]=str(row.eligible_stay).slice(1,-1).split(",");
            return <Item title={str(row.code)+" · "+(row.active?"Active":"Inactive")} key={str(row.id)}>
              <AdminForm property={property} command="coupon" initial={{...row,from,to}} fixed={{id:str(row.id)}}/>
            </Item>;
          })}
        </>;
      }
      case "qr": {
        const [{options},codes]=await Promise.all([inventory(),list("guest_qr_codes","*","created_at")]);
        return <><AdminForm command="qr" property={property}><SelectRows name="unit" label="QR location" rows={options} optional/></AdminForm>
          {codes.map(row=><Item title={str(row.location_name)+" · "+(row.revoked_at?"Revoked":"Active")} key={str(row.id)}>
            {!row.revoked_at && <><a href={"/admin/qr/"+row.id+"?property="+property}>Download printable PNG</a>
              <AdminForm command="qr_revoke" property={property} fixed={{id:str(row.id)}}/></>}
          </Item>)}
        </>;
      }
      case "ota": {
        const [{options},channels]=await Promise.all([inventory(),list("ota_channels","*,ota_mappings(*),ota_deliveries(*)","name",30)]);
        return <><AdminForm command="ota_channel" property={property}/>
          {channels.map(channel=><Item key={str(channel.id)} title={str(channel.name)+" · "+(channel.active?"Accepting signed imports":"Disabled")}>
            <p>Webhook path <code>/api/ota/{str(channel.id)}</code></p>
            <AdminForm command="ota_channel" property={property} initial={channel} fixed={{id:str(channel.id)}}/>
            <AdminForm command="ota_mapping" property={property} fixed={{id:str(channel.id)}}>
              <SelectRows name="unit" label="Local accommodation" rows={options}/>
            </AdminForm>
            <Table columns={["External room","Allocation"]} rows={(channel.ota_mappings as Row[]).map(mapping=>
              [str(mapping.external_room),options.find(option=>option.id===(mapping.house_id?"house:"+mapping.house_id:"bedroom:"+mapping.bedroom_id))?.label || "Unavailable"])}/>
            <Table columns={["Event","Reference","State","Details"]} rows={(channel.ota_deliveries as Row[]).slice(0,100).map(event=>
              [str(event.action),str(event.reservation_key),str(event.state),str(event.detail)])}/>
          </Item>)}</>;
      }
      case "loyalty": {
        const [rules,members]=await Promise.all([list("loyalty_programs","*","property_id"),list("loyalty_memberships","user_id,referral_code,referred_by,created_at","created_at")]);
        return <><AdminForm command="loyalty" property={property} initial={rules[0] || {referral_points:0,minimum_referral_paise:0,reward_days:90}}/>
          <Table columns={["Member","Reference","Joined","Referred by"]} rows={members.map(member=>
            [str(member.user_id),str(member.referral_code),str(member.created_at).slice(0,10),str(member.referred_by)])}/></>;
      }
      case "staff": {
        const rows=await list("staff_assignments","user_id,role,active","user_id");
        return <><AdminForm property={property} command="staff" initial={{active:true}}/>
          <Table columns={["User","Role","Status"]} rows={rows.map(row=>[str(row.user_id),words(row.role),row.active?"Active":"Inactive"])}/></>;
      }
      case "audit": {
        const rows=await list("audit_log","*","created_at");
        return <Table columns={["Time","Action","Record","Actor"]} rows={rows.map(row=>[str(row.created_at),str(row.action),str(row.record_id),str(row.actor||"System")])}/>;
      }
    }
  })();
  return <Page eyebrow="Management portal" title={screen.title} intro={screen.description}>
    <AdminNav property={property} role={assignment.role}/>{output}
  </Page>;
}
