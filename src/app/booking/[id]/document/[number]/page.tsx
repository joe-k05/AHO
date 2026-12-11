import {notFound} from "next/navigation";
import {Page} from "@/components/site";
import {accessibleBooking} from "@/lib/booking";
import {supabaseConfigured} from "@/lib/config";
import {db} from "@/lib/db";
import {money,uuid} from "@/lib/stay";
import {PrintDocument} from "./print";

export const metadata={title:"Reservation document",robots:{index:false,follow:false}};
const titles:Record<string,string>={pro_forma:"Pro forma statement",tax_invoice:"Accommodation tax invoice",credit_note:"Refund record"};

export default async function FinancialDocument({params}:{params:Promise<{id:string;number:string}>}) {
  const {id,number}=await params;
  if (!supabaseConfigured || !uuid.safeParse(id).success || !/^\d{1,15}$/.test(number) || !await accessibleBooking(id)) notFound();
  const {data}=await db().from("issued_documents").select("*").eq("reservation_id",id).eq("number",number).maybeSingle();
  const title=data && titles[data.document_type];
  if (!title) notFound();
  const details=data.snapshot as Record<string,unknown>;
  const taxes=(details.taxes || {}) as Record<string,number>;
  const price=details.price as {items?:{id:string;name:string;amount:number}[];discount?:number}|undefined;
  const labels:Record<string,string>={business:"Legal issuer",address:"Business address",gstin:"Issuer GSTIN",guest:"Guest",
    customer_address:"Billing address",customer_gstin:"Customer GSTIN",place_of_supply:"Place of supply",sac:"SAC",stay:"Stay",
    gateway_refund:"Refund reference",original_invoice:"Original tax invoice"};
  return <Page eyebrow={"AHO Havens · Document "+number} title={title}>
    <article className="panel narrow print-document">
      <p>Issued {new Intl.DateTimeFormat("en-IN",{dateStyle:"long",timeZone:"Asia/Kolkata"}).format(new Date(data.issued_at))}</p>
      <p>Booking {id}</p>
      {Object.entries(labels).filter(([key])=>details[key]).map(([key,label])=><div key={key} className="summary-line"><span>{label}</span><span>{String(details[key])}</span></div>)}
      {price?.items?.map(item=><div key={item.id} className="summary-line"><span>{item.name}</span><span>{money(item.amount)}</span></div>)}
      {price?.discount ? <div className="summary-line"><span>Discount</span><span>−{money(price.discount)}</span></div>:null}
      {details.taxable!=null && <div className="summary-line"><span>Taxable value</span><span>{money(Number(details.taxable))}</span></div>}
      {Object.entries(taxes).map(([name,value])=><div key={name} className="summary-line"><span>{name}</span><span>{money(value)}</span></div>)}
      <div className="summary-line"><strong>{data.document_type==="credit_note"?"Refunded":"Total"}</strong><strong>{money(Number(details.total))}</strong></div>
      {data.document_type==="pro_forma" && <p>Pro forma statement for reference.</p>}
      {data.document_type==="credit_note" && <p>Payment refund acknowledgment.</p>}
    </article><PrintDocument/>
  </Page>;
}
