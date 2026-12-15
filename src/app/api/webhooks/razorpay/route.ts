import {z} from "zod";
import {paymentConfig,supabaseConfigured} from "@/lib/config";
import {db} from "@/lib/db";
import {verifies} from "@/lib/razorpay";
import {recordRefund} from "@/lib/refunds";

const capture=z.object({payload:z.object({payment:z.object({entity:z.object({
  id:z.string().max(100),order_id:z.string().max(100),amount:z.number().int().positive(),currency:z.string().length(3),status:z.literal("captured")
})})})});

export async function POST(request:Request) {
  const config=paymentConfig();
  if (!config || !supabaseConfigured) return new Response(null,{status:503});
  const size=Number(request.headers.get("content-length")||0);
  if (size>131072) return new Response(null,{status:413});
  const body=await request.text();
  if (body.length>131072) return new Response(null,{status:413});
  const signature=request.headers.get("x-razorpay-signature")||"";
  if (!verifies(body,signature,config.webhook)) return new Response(null,{status:401});
  let event;
  try {event=JSON.parse(body);} catch {return new Response(null,{status:400});}
  if (["refund.processed","refund.failed"].includes(event?.event)) {
    return new Response(null,{status:await recordRefund(event?.payload?.refund?.entity)?204:503});
  }
  if (event?.event!=="payment.captured") return new Response(null,{status:204});
  const parsed=capture.safeParse(event);
  const eventId=request.headers.get("x-razorpay-event-id");
  if (!parsed.success || !eventId || eventId.length>150) return new Response(null,{status:400});
  const payment=parsed.data.payload.payment.entity;
  const {error}=await db().rpc("capture_payment",{p_event:eventId,p_order:payment.order_id,p_payment:payment.id,p_amount:payment.amount,p_currency:payment.currency});
  return new Response(null,{status:error?503:204});
}
