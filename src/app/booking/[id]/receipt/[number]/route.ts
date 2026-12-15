import {accessibleBooking} from "@/lib/booking";
import {supabaseConfigured} from "@/lib/config";
import {db} from "@/lib/db";
import {receiptPdf} from "@/lib/receipt";
import {uuid} from "@/lib/stay";

export async function GET(_:Request,{params}:{params:Promise<{id:string;number:string}>}) {
  const {id,number}=await params;
  if (!supabaseConfigured || !uuid.safeParse(id).success || !/^\d{1,15}$/.test(number) || !await accessibleBooking(id)) return new Response(null,{status:404});
  const {data}=await db().from("issued_documents").select("number,issued_at,snapshot")
    .eq("reservation_id",id).eq("number",number).eq("document_type","payment_receipt").maybeSingle();
  if (!data) return new Response(null,{status:404});
  const pdf=await receiptPdf(data);
  return new Response(new Blob([new Uint8Array(pdf)]),{headers:{"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="aho-receipt-'+number+'.pdf"',"Cache-Control":"private, no-store"}});
}
