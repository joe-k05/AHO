"use server";
import {z} from "zod";
import {db,throttle} from "@/lib/db";
import {accessibleBooking} from "@/lib/booking";
import {paymentConfig} from "@/lib/config";
import {razorpay,verifies} from "@/lib/razorpay";
import {revalidatePath} from "next/cache";

export async function openPayment(id:string,kind:"advance"|"balance") {
  const gateway=paymentConfig();
  if (!gateway || !z.uuid().safeParse(id).success || !["advance","balance"].includes(kind)
      || !await accessibleBooking(id) || !await throttle("payment",25)) return {error:"Payment is unavailable."};
  const {data:record,error}=await db().rpc("start_payment",{p_booking:id,p_kind:kind});
  if (error || !record) return {error:"Payment is unavailable or already processing."};
  try {
    let order=record.gateway_order_id;
    if (!order) {
      const response=await razorpay("orders",{amount:record.amount_paise,currency:record.currency,receipt:record.id});
      if (typeof response.id!=="string" || response.amount!==record.amount_paise || response.currency!==record.currency) throw new Error("Unexpected order");
      order=response.id;
      const {error:saveError}=await db().from("payments").update({gateway_order_id:order,state:"open"}).eq("id",record.id).eq("state","creating");
      if (saveError) throw saveError;
    }
    return {order,amount:record.amount_paise as number,currency:record.currency as string,key:gateway.key};
  } catch { return {error:"Could not start checkout. Contact AHO Havens if the payment remains pending."}; }
}

export async function verifyPayment(id:string,result:unknown) {
  const schema=z.object({razorpay_order_id:z.string().regex(/^order_[a-zA-Z0-9]+$/),razorpay_payment_id:z.string().regex(/^pay_[a-zA-Z0-9]+$/),razorpay_signature:z.string().length(64)});
  const input=schema.safeParse(result);
  const config=paymentConfig();
  if (!config || !input.success || !z.uuid().safeParse(id).success || !await accessibleBooking(id) || !await throttle("verify-payment",40)) return false;
  const {razorpay_order_id:order,razorpay_payment_id:payment,razorpay_signature:signature}=input.data;
  if (!verifies(order+"|"+payment,signature,config.secret)) return false;
  const {data:record}=await db().from("payments").select("id").eq("reservation_id",id).eq("gateway_order_id",order).maybeSingle();
  if (!record) return false;
  try {
    const verified=await razorpay("payments/"+payment);
    if (verified.status!=="captured" || verified.id!==payment || verified.order_id!==order) return false;
    const {error}=await db().rpc("capture_payment",{p_event:"checkout:"+payment,p_order:order,p_payment:payment,
      p_amount:verified.amount,p_currency:verified.currency});
    revalidatePath("/booking/"+id);
    return !error;
  } catch { return false; }
}
