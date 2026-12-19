import Link from "next/link";
import {z} from "zod";
import {Page,Empty} from "@/components/site";
import {db,staff} from "@/lib/db";
import {AdminNav} from "../nav";

export default async function Customers({searchParams}:{searchParams:Promise<{property?:string;q?:string}>}) {
  const query=await searchParams;
  const {assignments:[assignment]}=await staff(z.uuid().safeParse(query.property).data,["owner","manager","front_desk"]);
  const property=assignment.property_id;
  const search=typeof query.q==="string"?query.q.trim().slice(0,100):"";
  const escaped=search.replace(/[\\%_]/g,"\\$&");
  let records=db().from("reservations").select("guest_name,guest_email,status,stay,created_at")
    .eq("property_id",property).not("guest_email","is",null).not("status","in","(held,expired)")
    .order("created_at",{ascending:false}).limit(150);
  if(search) records=records.ilike("guest_email","%"+escaped+"%");
  const {data,error}=await records;
  const contacts=new Map<string,NonNullable<typeof data>[number]>();
  for(const row of data||[]) if(row.guest_email && !contacts.has(row.guest_email)) contacts.set(row.guest_email,row);
  return <Page eyebrow="Management portal" title="Customers" intro="Guest contact details from the most recent reservations at this property.">
    <AdminNav property={property} role={assignment.role}/>
    <form action="/admin/customers" className="calendar-control">
      <input type="hidden" name="property" value={property}/>
      <label>Search guest email<input type="search" name="q" defaultValue={search} maxLength={100}/></label>
      <button className="button small">Search</button>
      <Link href={"/admin/customers?property="+property}>Clear</Link>
    </form>
    {error?<Empty>Could not load customers.</Empty>:contacts.size===0?<Empty>No customers matched.</Empty>:<div className="table-wrap">
      <table><thead><tr><th>Guest</th><th>Email</th><th>Latest recorded stay</th><th>Status</th></tr></thead>
      <tbody>{Array.from(contacts,([email,row])=><tr key={email}><td>{row.guest_name}</td><td>{email}</td><td>{row.stay}</td><td>{row.status.replaceAll("_"," ")}</td></tr>)}</tbody></table>
    </div>}
  </Page>;
}
