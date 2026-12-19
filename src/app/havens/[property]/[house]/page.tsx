import {SaveHaven} from "@/components/saved-havens";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Page,Photo} from "@/components/site";
import {properties,houses} from "@/lib/public";
import {db} from "@/lib/db";
import {paymentConfig} from "@/lib/config";
import {unitAmenities} from "@/lib/public";
import {money} from "@/lib/stay";

export default async function House({params}:{params:Promise<{property:string;house:string}>}) {
  const key=await params;
  const property=(await properties()).find(p=>p.slug===key.property);
  const house=(await houses()).find(h=>h.slug===key.house && h.property_id===property?.id);
  if (!property || !house) notFound();
  const {data:rooms}=await db().from("bedrooms").select("id,name,slug,capacity").eq("house_id",house.id).eq("published",true).eq("out_of_service",false).order("name");
  const facilities=await unitAmenities(property.id,"house",house.id);
  return <Page eyebrow={property.name} title={house.name} intro={house.description}>
    <SaveHaven href={"/havens/"+key.property+"/"+key.house} name={house.name}/>
    <Photo url={house.image_url} alt={house.name}/>
    <div className="panel"><p>Up to {house.capacity} guests</p>{house.bathroom_count!=null && <p>Bathrooms {house.bathroom_count}</p>}{house.room_booking && !!rooms?.length && <p>Published bedrooms {rooms.length}</p>}{house.whole_booking && house.rate_paise && <p>Entire house from {money(house.rate_paise)} per night</p>}
    {house.rules && <p className="prose">{house.rules}</p>}</div>
    {house.room_booking && rooms?.length ? <><h2>Bedrooms</h2><ul>{rooms.map(room=><li key={room.id}><Link href={"/havens/"+key.property+"/"+key.house+"/"+room.slug}>{room.name}</Link> · up to {room.capacity} guests</li>)}</ul></>:null}
    {facilities.length>0 && <div className="panel"><h3>Amenities</h3><ul>{facilities.map(item=><li key={item.name}>{item.name}{item.chargeable===null?"":item.chargeable?" · Chargeable":" · Complimentary"}</li>)}</ul></div>}
    {property.booking_enabled && paymentConfig() ? <Link className="button" href={"/book?property="+property.id}>Check availability</Link>:<Link className="text-link" href="/contact">Stay enquiries</Link> }
  </Page>;
}
