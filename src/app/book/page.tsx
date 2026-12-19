import Link from "next/link";
import {Page,Empty} from "@/components/site";
import {properties,houses} from "@/lib/public";
import {paymentConfig} from "@/lib/config";
import {localDate,searchInput,money} from "@/lib/stay";
import {db} from "@/lib/db";
import {quoteStay} from "@/lib/booking";

export const metadata={title:"Find a stay"};
export default async function BookingSearch({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const params=await searchParams;
  const enabled=(await properties()).filter(property=>property.booking_enabled);
  if (!enabled.length || !paymentConfig()) return <Page eyebrow="Reservations" title="Find a stay"><Empty><p>Online reservations are currently closed.</p><Link href="/contact">View contact information</Link></Empty></Page>;
  const kind=params.kind==="house" || params.kind==="bedroom" ? params.kind : "";
  const query=searchInput.safeParse(params);
  const matching=query.success && enabled.some(p=>p.id===query.data.property) ? query.data : null;
  const results=matching ? await (async()=>{
    const collection=(await houses()).filter(h=>h.property_id===matching.property);
    const {data:rooms}=await db().from("bedrooms").select("id,name,capacity,house_id").eq("property_id",matching.property).eq("published",true).eq("out_of_service",false);
    const candidates=[
      ...collection.filter(h=>h.whole_booking).map(h=>({id:h.id,kind:"house" as const,name:h.name,capacity:h.capacity})),
      ...(rooms || []).filter(room=>collection.some(h=>h.id===room.house_id && h.room_booking)).map(room=>({id:room.id,kind:"bedroom" as const,name:room.name,capacity:room.capacity}))
    ];
    const checks=await Promise.all(candidates.filter(unit=>!kind || unit.kind===kind).map(async unit=>({unit,quote:await quoteStay({...matching,adults:1,children:0},[unit])})));
    return checks.filter(row=>row.quote);
  })() : [];
  return <Page eyebrow="Reservations" title="Find a stay">
    <p><Link className="text-link" href={"/availability?property="+(params.property||enabled[0].id)}>Browse the availability calendar</Link></p>
    <form className="panel form-stack" action="/book">
      <label>Property<select name="property" defaultValue={params.property||enabled[0].id}>{enabled.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <div className="form-row"><label>Check in<input type="date" name="arrival" min={localDate()} defaultValue={params.arrival} required/></label>
      <label>Check out<input type="date" name="departure" min={localDate()} defaultValue={params.departure} required/></label>
      <label>Adults<input type="number" name="adults" min="1" max="100" defaultValue={params.adults||2} required/></label>
      <label>Children<input type="number" name="children" min="0" max="100" defaultValue={params.children||0} required/></label>
      <label>Stay type<select name="kind" defaultValue={kind}><option value="">Any stay</option><option value="house">Entire house</option><option value="bedroom">Bedroom</option></select></label></div>
      <button className="button">Search accommodation</button>
    </form>
    {params.arrival && !matching && <p role="alert">Choose valid dates, a property and a guest count.</p>}
    {matching && (results.length ? <form action="/checkout" className="panel form-stack">
      {Object.entries(matching).map(([name,value])=><input type="hidden" key={name} name={name} value={value}/>)}
      <h2>Available for your dates</h2>
      <p>Select one or more units. Checkout validates combined capacity and checks for overlap between selected houses and bedrooms.</p>
      {results.map(({unit,quote})=><label className="check" key={unit.id}><input type="checkbox" name="unit" value={unit.kind+":"+unit.id}/>
        {unit.name} · {unit.kind==="house"?"Entire house":"Bedroom"} · Up to {unit.capacity} guests · {money(quote!.total)}</label>)}
      <button className="button">Review selection</button>
    </form> : <Empty>No accommodation is available for those dates.</Empty>)}
  </Page>;
}
