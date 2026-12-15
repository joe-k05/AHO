import {Page,Empty} from "@/components/site";
import {db,staff} from "@/lib/db";
import {paymentConfig} from "@/lib/config";
import {money,localDate} from "@/lib/stay";
import {AdminNav} from "./nav";
import {z} from "zod";

export default async function Admin({searchParams}:{searchParams:Promise<Record<string,string>>}) {
  const params=await searchParams;
  const selected=z.uuid().safeParse(params.property).data;
  const {assignments}=await staff(selected);
  const assignment=assignments[0];
  const today=localDate();
  const start=z.iso.date().safeParse(params.from).data || today.slice(0,8)+"01";
  const end=z.iso.date().safeParse(params.to).data || new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
  const finance=["owner","manager","accountant","auditor"].includes(assignment.role);
  const {data,error}=start<end?await db().rpc("property_summary",{p_property:assignment.property_id,p_start:start,p_end:end}):{data:null,error:true};
  return <Page eyebrow="Management portal" title="Property overview">
    <AdminNav property={assignment.property_id} role={assignment.role}/>
    <form className="panel form-stack" action="/admin"><label>Property<select name="property" defaultValue={assignment.property_id}>
      {(selected?(await staff()).assignments:assignments).map(row=><option key={row.property_id} value={row.property_id}>
        {(row.properties as unknown as {name:string})?.name || row.property_id}</option>)}</select></label>
      <div className="form-row"><label>Period start<input name="from" type="date" defaultValue={start}/></label>
      <label>Period end (exclusive)<input name="to" type="date" defaultValue={end}/></label></div>
      <button className="button small">Apply filters</button></form>
    {error ? <Empty>Could not load this period.</Empty> : <div className="metrics">
      {Object.entries(data as Record<string,number>).filter(([name])=>finance || !/payment|balance|expense/i.test(name)).map(([name,value])=>
        <div className="panel" key={name}><strong>{name}</strong><p>{/payment|balance|expense/i.test(name)?money(value):value}</p></div>)}
    </div>}
    {finance && <div className="panel"><h3>Integration status</h3>
      <p>Supabase database · Query {error?"failed":"verified"}</p>
      <p>Razorpay · {paymentConfig()?.mode==="test"?"Test credentials set, awaiting provider verification":
        paymentConfig()?.mode==="live"?"Live credentials set, awaiting provider verification":"Disabled or unconfigured"}</p>
      <p>Resend, automated WhatsApp, OTA and AI concierge · Disabled</p>
    </div>}
  </Page>;
}
