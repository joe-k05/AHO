import {notFound} from "next/navigation";
import Link from "next/link";
import {Page} from "@/components/site";
import {accessibleBooking} from "@/lib/booking";
import {paymentConfig,supabaseConfigured} from "@/lib/config";
import {money,uuid} from "@/lib/stay";
import {Pay} from "./pay";
import {GuestForm} from "./guest";
import {db} from "@/lib/db";

export const metadata={title:"Reservation",robots:{index:false,follow:false}};
export default async function Reservation({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!supabaseConfigured || !uuid.safeParse(id).success) notFound();
  const booking=await accessibleBooking(id);
  if (!booking) notFound();
  const paid=booking.payments.filter(p=>p.state==="captured").reduce((total,p)=>total+p.amount_paise,0);
  const balance=booking.total_paise-paid;
  const liveHold=["held","awaiting_payment"].includes(booking.status) && booking.expires_at && new Date(booking.expires_at)>new Date();
  const canPayBalance=["confirmed","checked_in","checked_out"].includes(booking.status) && balance>=100;
  const status=!liveHold && ["held","awaiting_payment"].includes(booking.status)?"expired":booking.status;
  const client=db();
  const [requests,menu,orders,documents]=await Promise.all([
    client.from("guest_requests").select("id,kind,state").eq("reservation_id",id).order("created_at",{ascending:false}).limit(20),
    status==="checked_in" ? client.from("menu_items").select("id,name,rate_paise,details,allergens").eq("property_id",booking.property_id).eq("available",true).limit(100) : {data:[]},
    client.from("food_orders").select("id,item_name,quantity,state").eq("reservation_id",id).order("created_at",{ascending:false}).limit(20),
    client.from("issued_documents").select("number,document_type").eq("reservation_id",id).order("number")
  ]);
  return <Page eyebrow="Your reservation" title={status==="confirmed"?"Your stay is confirmed":"Reservation details"}>
    {paymentConfig()?.mode==="test" && <p className="status">Test environment. Payments here do not reserve a real stay.</p>}
    <div className="panel narrow summary-list">
      <div className="summary-line"><span>Reference</span><code>{id}</code></div>
      <div className="summary-line"><span>Guest</span><span>{booking.guest_name}</span></div>
      <div className="summary-line"><span>Status</span><strong>{status.replaceAll("_"," ")}</strong></div>
      <div className="summary-line"><span>Total</span><span>{money(booking.total_paise)}</span></div>
      <div className="summary-line"><span>Paid</span><span>{money(paid)}</span></div>
      <div className="summary-line"><span>Outstanding</span><span>{money(balance)}</span></div>
      {liveHold && <p>Held until {new Intl.DateTimeFormat("en-IN",{timeStyle:"short",dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(booking.expires_at!))} IST.</p>}
      {booking.payments.some(p=>p.state==="review") && <p>A payment needs manual reconciliation. <Link href="/contact">Contact AHO Havens</Link>.</p>}
    </div>
    {paymentConfig() && (liveHold || canPayBalance) && <Pay id={id} kind={liveHold?"advance":"balance"} amount={liveHold?booking.due_now_paise:balance}/>}
    {documents.data?.map(doc=><p key={doc.number}><Link href={"/booking/"+id+(doc.document_type==="payment_receipt"?"/receipt/":"/document/")+doc.number}>{doc.document_type==="payment_receipt"?"Download payment receipt":doc.document_type==="credit_note"?"View refund record":doc.document_type==="tax_invoice"?"View accommodation tax invoice":"View pro forma statement"} {doc.number}</Link></p>)}
    <details className="panel narrow"><summary>Guest services and requests</summary>
      <GuestForm id={id} kind="request"/>
      {requests.data?.length ? <ul>{requests.data.map(request=><li key={request.id}>{request.kind.replaceAll("_"," ")} · {request.state.replaceAll("_"," ")}</li>)}</ul>:null}
    </details>
    {menu.data?.length ? <details className="panel narrow"><summary>Room service menu</summary>
      <ul>{menu.data.map(item=><li key={item.id}>{item.name} · {money(item.rate_paise)}{item.details && <p>{item.details}</p>}{item.allergens && <p>Allergens {item.allergens}</p>}</li>)}</ul>
      <GuestForm id={id} kind="food" menu={menu.data}/>
    </details>:null}
    {orders.data?.length ? <div className="panel narrow"><h3>Food orders</h3><ul>{orders.data.map(order=><li key={order.id}>{order.quantity} × {order.item_name} · {order.state}</li>)}</ul></div>:null}
    {status==="checked_out" && <details className="panel narrow"><summary>Review your stay</summary><GuestForm id={id} kind="review"/></details>}
  </Page>;
}
