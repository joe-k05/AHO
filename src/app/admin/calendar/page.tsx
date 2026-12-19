import Link from "next/link";
import {z} from "zod";
import {AvailabilityCalendar} from "@/components/availability-calendar";
import {Empty,Page} from "@/components/site";
import {db,staff} from "@/lib/db";
import {addDays,calendarDays,calendarStart,type CalendarRoom} from "@/lib/calendar";
import {AdminNav} from "../nav";

export default async function StaffCalendar({searchParams}:{searchParams:Promise<{property?:string;start?:string}>}) {
  const query=await searchParams;
  const {assignments:[assignment]}=await staff(z.uuid().safeParse(query.property).data,["owner","manager","front_desk"]);
  const property=assignment.property_id;
  const start=calendarStart(query.start);
  const days=calendarDays(start,7);
  const {data,error}=await db().rpc("room_calendar",{p_property:property,p_start:start,p_days:days.length,p_guest:false});
  return <Page eyebrow="Management portal" title="Occupancy calendar" intro="Night-by-night inventory for this property, including active holds and blocks.">
    <AdminNav property={property} role={assignment.role}/>
    <form className="calendar-control" action="/admin/calendar">
      <input type="hidden" name="property" value={property}/>
      <label>Week beginning<input type="date" name="start" defaultValue={start} required/></label>
      <button className="button small">Show week</button>
      <Link className="button small" href={"/admin/calendar?property="+property+"&start="+addDays(start,-7)}>Previous week</Link>
      <Link className="button small" href={"/admin/calendar?property="+property+"&start="+addDays(start,7)}>Next week</Link>
    </form>
    {error ? <Empty>Calendar is temporarily unavailable.</Empty>:<AvailabilityCalendar rooms={(data||[]) as CalendarRoom[]} days={days}/>}
  </Page>;
}
