import Link from "next/link";
import {Page,Empty} from "@/components/site";
import {HoldForm} from "@/components/forms";
import {paymentConfig,supabaseConfigured} from "@/lib/config";
import {bookingPolicies} from "@/lib/public";
import {hash} from "@/lib/db";
import {quoteStay} from "@/lib/booking";
import {money,searchInput,selectionInput,parseUnits} from "@/lib/stay";


export const metadata={title:"Review your stay",robots:{index:false,follow:false}};
export default async function Checkout({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const params=await searchParams;
  const search=searchInput.safeParse(params);
  const units=selectionInput.safeParse(parseUnits(params.unit));
  const coupon=typeof params.coupon==="string" && /^[A-Za-z0-9-]{2,30}$/.test(params.coupon)?params.coupon:undefined;
  const ready=supabaseConfigured && paymentConfig();
  const quote=ready && search.success && units.success ? await quoteStay(search.data,units.data,coupon):null;
  const policies=quote && search.success ? await bookingPolicies(search.data.property):null;
  if (!quote || !search.success || !units.success || !policies) return <Page eyebrow="Reservations" title="Review your stay">
    <Empty><p>We couldn’t quote this selection. Review the available dates, guest capacity and accommodation.</p><Link href="/book">Return to booking search</Link></Empty>
  </Page>;
  return <Page eyebrow="Reservations" title="Review your stay" intro={search.data.arrival+" to "+search.data.departure}>
    <form action="/checkout" className="form-stack panel narrow">
      {Object.entries(search.data).map(([name,value])=><input key={name} name={name} value={value} type="hidden"/>)}
      {units.data.map(unit=><input key={unit.id} name="unit" value={unit.kind+":"+unit.id} type="hidden"/>)}
      <label>Coupon code<input name="coupon" pattern="[A-Za-z0-9-]{2,30}" maxLength={30} defaultValue={coupon}/></label>
      <button className="button small">Update price</button>
    </form>
    <section className="panel narrow summary-list" aria-label="Price breakdown">
      {quote.items.map(item=><div key={item.id}><strong>{item.name}</strong>
        {item.nights.map(night=><div className="summary-line" key={night.date}><span>{night.date}</span><span>{money(night.amount)}</span></div>)}</div>)}
      <div className="summary-line"><span>Accommodation subtotal</span><span>{money(quote.subtotal)}</span></div>
      {quote.discount && <div className="summary-line"><span>Coupon {quote.coupon}</span><span>−{money(quote.discount)}</span></div>}
      <div className="summary-line"><span>Tax</span><span>{money(quote.tax)}</span></div>
      <div className="summary-line"><strong>Total</strong><strong>{money(quote.total)}</strong></div>
    </section>
    <section className="panel narrow" aria-label="Booking policies">{Object.entries(policies).map(([slug,policy])=>
      <details key={slug}><summary>{policy.title}</summary><p className="prose">{policy.body}</p></details>)}</section>
    <HoldForm search={search.data} units={units.data} total={quote.total} advance={quote.advance} coupon={quote.coupon} policySignature={hash(JSON.stringify(Object.entries(policies).sort()))}/>
  </Page>;
}
