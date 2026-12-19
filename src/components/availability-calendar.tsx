import type {CalendarRoom} from "@/lib/calendar";

type CalendarRow={name:string;days:Map<string,CalendarRoom["status"]>};

export function AvailabilityCalendar({rooms,days,guest}:{rooms:CalendarRoom[];days:string[];guest?:boolean}) {
  const rows=new Map<string,CalendarRow>();
  function add(id:string,name:string,day:string,status:CalendarRoom["status"]) {
    const row=rows.get(id) || {name,days:new Map()};
    const previous=row.days.get(day);
    if (!previous || previous==="available") row.days.set(day,status);
    rows.set(id,row);
  }
  for(const room of rooms) {
    if (guest && room.whole_booking) add(room.house_id,room.house_name+" · Entire house",room.day,room.status);
    if (room.room_name && (!guest || room.room_booking)) add(room.room_id,room.house_name+" · "+room.room_name,room.day,room.status);
  }
  const format=new Intl.DateTimeFormat("en-IN",{timeZone:"UTC",day:"numeric",month:"short"});
  return rows.size ? <div className="table-wrap" role="region" aria-label="Stay dates" tabIndex={0}>
    <table className="calendar-grid">
      <thead><tr><th scope="col">Accommodation</th>{days.map(day=><th key={day} scope="col"><time dateTime={day}>{format.format(new Date(day))}</time></th>)}</tr></thead>
      <tbody>{Array.from(rows,([id,row])=><tr key={id}>
        <th scope="row">{row.name}</th>{days.map(day=>{
          const status=row.days.get(day);
          const text=status==="available"?"Available":status==="reserved" && !guest?"Reserved":status?"Unavailable":"Unknown";
          return <td key={day} className={status==="available"?"calendar-free":status?"calendar-blocked":"calendar-unknown"}>{text}</td>;
        })}
      </tr>)}</tbody>
    </table>
  </div>:<p>No accommodation is listed for this calendar.</p>;
}
