import Link from "next/link";
import {redirect} from "next/navigation";
import {Page,Empty} from "@/components/site";
import {DisplayName} from "@/components/display-name";
import {currentUser,db} from "@/lib/db";
import {logout} from "@/app/actions";
import {money} from "@/lib/stay";

export const metadata={title:"My bookings",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";

type Payment={amount_paise:number;kind:string;state:string;created_at:string};
export default async function Account() {
  const user=await currentUser();
  if (!user) redirect("/login");
  const client=db();
  const [reservations,{data:assignment},messages]=await Promise.all([
    client.from("reservations").select("id,stay,status,total_paise,properties(name),payments(amount_paise,kind,state,created_at)")
      .eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
    client.from("staff_assignments").select("role").eq("user_id",user.id).eq("active",true).limit(1).maybeSingle(),
    client.from("enquiries").select("id,kind,state,message,created_at,enquiry_replies(body,created_at)")
      .eq("guest_user_id",user.id).order("created_at",{ascending:false}).limit(40)
  ]);
  const rows=reservations.data || [];
  const paid=rows.flatMap(row=>(row.payments as Payment[]).filter(item=>item.state==="captured").map(item=>({...item,bookingId:row.id})))
    .sort((a,b)=>b.created_at.localeCompare(a.created_at));
  const name=user.user_metadata?.display_name;
  const date=(value:string)=>new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(value));
  return <Page eyebrow="Guest account" title="My bookings" intro={typeof name==="string" ? name+" · "+user.email : user.email}>
    <nav className="portal-links" aria-label="Guest account sections">
      <a href="#bookings">Bookings</a><a href="#payments">Payment history</a><a href="#messages">Messages</a>
      <Link href="/account/saved">Saved havens</Link><Link href="/account/rewards">Rewards</Link>
      {assignment && <Link href="/admin">Management portal</Link>}
      <form action={logout}><button className="button small">Sign out</button></form>
    </nav>
    <section className="portal-panel" id="bookings">
      <h2>Reservations</h2>
      {reservations.error?<Empty>Could not load your reservations.</Empty>:rows.length ? <div className="table-wrap"><table>
        <thead><tr><th>Stay</th><th>Status</th><th>Total</th><th>Reservation</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.id}><td>{row.stay}</td><td>{row.status.replaceAll("_"," ")}</td><td>{money(row.total_paise)}</td>
          <td><Link href={"/booking/"+row.id}>View reservation</Link></td></tr>)}</tbody>
      </table></div>:<p>No reservations are linked to your account.</p>}
    </section>
    <section className="portal-panel" id="payments">
      <h2>Payment history</h2>
      {paid.length?<ul className="portal-list">{paid.map((item,index)=><li key={item.bookingId+"-"+index}>
        <time dateTime={item.created_at}>{date(item.created_at)}</time>
        {money(item.amount_paise)} · {item.kind} · <Link href={"/booking/"+item.bookingId}>Reservation and receipts</Link>
      </li>)}</ul>:<p>{reservations.error?"Could not load your payments.":"No captured payments yet."}</p>}
    </section>
    <section className="portal-panel" id="messages">
      <h2>Messages</h2>
      {messages.error?<p>Enquiry messages are temporarily unavailable.</p>:messages.data?.length?<ul className="portal-list">
        {messages.data.map(message=><li key={message.id}>
          <time dateTime={message.created_at}>{date(message.created_at)}</time>
          <strong>{message.kind==="event"?"Event enquiry":"Stay enquiry"} · {message.state}</strong>
          <p className="prose">{message.message}</p>
          {(message.enquiry_replies as {body:string;created_at:string}[]).toSorted((a,b)=>a.created_at.localeCompare(b.created_at)).map(reply=>
            <blockquote key={reply.created_at}><time dateTime={reply.created_at}>{date(reply.created_at)}</time><p className="prose">{reply.body}</p></blockquote>)}
        </li>)}</ul>:<p>Replies to enquiries submitted while signed in appear here.</p>}
      <Link className="text-link" href="/events">Explore event enquiries</Link>
    </section>
    <DisplayName value={typeof name==="string"?name:""}/>
  </Page>;
}
