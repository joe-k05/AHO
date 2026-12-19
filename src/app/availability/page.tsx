import Link from "next/link";
import {z} from "zod";
import {AvailabilityCalendar} from "@/components/availability-calendar";
import {Empty,Page} from "@/components/site";
import {properties} from "@/lib/public";
import {db} from "@/lib/db";
import {addDays,calendarDays,calendarStart,type CalendarRoom} from "@/lib/calendar";
import {localDate} from "@/lib/stay";
import {paymentConfig} from "@/lib/config";

export const metadata={title:"Availability"};
export default async function Availability({searchParams}:{searchParams:Promise<{property?:string;start?:string}>}) {
  const query=await searchParams;
  const options=(await properties()).filter(property=>property.booking_enabled);
  const property=options.find(item=>item.id===z.uuid().safeParse(query.property).data) || options[0];
  if (!property || !paymentConfig()) return <Page eyebrow="Plan a stay" title="Availability"><Empty><p>Online reservations are currently closed.</p><Link href="/contact">Contact AHO Havens</Link></Empty></Page>;
  const today=localDate();
  const start=[calendarStart(query.start),today].sort()[1];
  const days=calendarDays(start,7);
  const {data,error}=await db().rpc("room_calendar",{p_property:property.id,p_start:start,p_days:days.length,p_guest:true});
  return <Page eyebrow="Plan a stay" title="Availability" intro="Check a week of nights, then confirm dates and guest details in the booking search.">
    <form action="/availability" className="calendar-control">
      <label>Property<select name="property" defaultValue={property.id}>{options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Week beginning<input type="date" name="start" min={today} max={addDays(today,730)} defaultValue={start} required/></label>
      <button className="button small">Show week</button>
      <Link className="button small" href={"/availability?property="+property.id+"&start="+addDays(start,7)}>Next week</Link>
    </form>
    {error ? <Empty>Calendar is temporarily unavailable.</Empty>:<AvailabilityCalendar rooms={(data||[]) as CalendarRoom[]} days={days} guest/>}
    <Link className="text-link" href={"/book?property="+property.id+"&arrival="+start}>Find a stay</Link>
  </Page>;
}
