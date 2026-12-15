import {Page,Empty,HouseCard} from "@/components/site";
import {houses,properties} from "@/lib/public";
import {ArrowUpRight} from "lucide-react";
import Link from "next/link";
import {HousePreviews} from "@/components/house-previews";
import {paymentConfig} from "@/lib/config";

export const metadata={title:"Our Havens",alternates:{canonical:"/havens"}};
export default async function Havens({searchParams}:{searchParams:Promise<Record<string,string>>}) {
  const [collection,all,search]=await Promise.all([houses(),properties(),searchParams]);
  const count=Number(search.guests)||0;
  const display=collection.filter(h=>(!search.property || h.property_id===search.property) && h.capacity>=count);
  if (search.sort==="price") display.sort((a,b)=>(a.rate_paise||Infinity)-(b.rate_paise||Infinity));
  return <Page eyebrow="Accommodation" title="Our Havens" intro="Stay in an entire house or choose an individual bedroom.">
    {collection.length ? <form className="form-stack panel" action="/havens"><div className="form-row">
      <label>Property<select name="property" defaultValue={search.property||""}><option value="">All properties</option>{all.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
      <label>Minimum capacity<input type="number" name="guests" min="1" max="100" defaultValue={count||undefined}/></label>
      <label>Sort by<select name="sort" defaultValue={search.sort||"name"}><option value="name">Name</option><option value="price">Lowest house rate</option></select></label>
    </div><button className="button">Apply filters</button></form> : null}
    {display.length ? <div className="card-grid">{display.map(h=><HouseCard key={h.id} house={h} property={all.find(p=>p.id===h.property_id)!.slug}/>)}</div> :
      <Empty>{collection.length?"No accommodation matches these filters.":"Accommodation listings will appear once they are published."}</Empty>}
    <section className="section" aria-label="Photographic previews"><HousePreviews/></section>
    <Link className="button" href={paymentConfig() && all.some(property=>property.booking_enabled)?"/book":"/contact"}>Plan your stay <ArrowUpRight size={16}/></Link>
  </Page>;
}
