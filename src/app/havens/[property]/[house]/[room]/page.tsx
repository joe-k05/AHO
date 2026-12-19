import {SaveHaven} from "@/components/saved-havens";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Page,Photo} from "@/components/site";
import {db} from "@/lib/db";
import {houses,properties} from "@/lib/public";
import {paymentConfig} from "@/lib/config";
import {unitAmenities} from "@/lib/public";
import {money} from "@/lib/stay";

export default async function Bedroom({params}:{params:Promise<{property:string;house:string;room:string}>}) {
  const key=await params;
  const property=(await properties()).find(p=>p.slug===key.property);
  const house=(await houses()).find(h=>h.slug===key.house && h.property_id===property?.id);
  if (!house?.room_booking || !property) notFound();
  const {data:room}=await db().from("bedrooms").select("id,name,description,capacity,bed_setup,bathroom_details,rate_paise,image_url")
    .eq("house_id",house.id).eq("slug",key.room).eq("published",true).eq("out_of_service",false).maybeSingle();
  if (!room) notFound();
  const facilities=await unitAmenities(property.id,"bedroom",room.id);
  return <Page eyebrow={house.name} title={room.name} intro={room.description}>
    <SaveHaven href={"/havens/"+key.property+"/"+key.house+"/"+key.room} name={room.name}/>
    <Photo url={room.image_url} alt={room.name}/><div className="panel">
      <p>Up to {room.capacity} guests</p>{room.bed_setup && <p>{room.bed_setup}</p>}{room.bathroom_details && <p>{room.bathroom_details}</p>}{room.rate_paise && <p>From {money(room.rate_paise)} per night</p>}
    </div>{facilities.length>0 && <div className="panel"><h3>Amenities</h3><ul>{facilities.map(item=><li key={item.name}>{item.name}{item.chargeable===null?"":item.chargeable?" · Chargeable":" · Complimentary"}</li>)}</ul></div>}
    {property.booking_enabled && paymentConfig() ? <Link className="button" href={"/book?kind=bedroom&property="+property.id}>Check availability</Link>:<Link className="text-link" href="/contact">Stay enquiries</Link> }
  </Page>;
}
