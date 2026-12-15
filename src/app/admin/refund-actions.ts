"use server";
import {z} from "zod";
import {revalidatePath} from "next/cache";
import {db,staff} from "@/lib/db";
import {paymentConfig} from "@/lib/config";
import {razorpay} from "@/lib/razorpay";
import {recordRefund} from "@/lib/refunds";
import type {FormState} from "@/app/actions";

export async function submitRefund(_:FormState,form:FormData):Promise<FormState> {
  const input=z.object({property:z.uuid(),booking:z.uuid(),key:z.uuid(),payment:z.string().regex(/^pay_[A-Za-z0-9]+$/),
    amount:z.coerce.number().int().min(1).max(1000000000),reason:z.string().trim().min(2).max(150)}).safeParse(Object.fromEntries(form));
  if (!input.success || !paymentConfig() || form.get("approve")!=="on") return {message:"Confirm a valid refund request.",error:true};
  const value=input.data;
  const {user}=await staff(value.property,["owner","accountant"]);
  const {data,error}=await db().rpc("reserve_refund",{p_property:value.property,p_booking:value.booking,
    p_payment:value.payment,p_amount:value.amount,p_reason:value.reason,p_actor:user.id,p_key:value.key});
  if (error || !data) return {message:"This amount could not be reserved for refund.",error:true};
  if (data.state==="processed" || data.state==="failed") return {message:"Refund already "+data.state+"."};
  try {
    const reply=data.gateway_refund_id ? await razorpay("payments/"+value.payment+"/refunds/"+data.gateway_refund_id)
      : await razorpay("payments/"+value.payment+"/refund",{amount:value.amount,receipt:value.key,speed:"normal"},{"X-Refund-Idempotency":value.key});
    if (!await recordRefund(reply)) throw new Error("Refund record mismatch");
    revalidatePath("/admin/payments");
    return {message:"Refund status retrieved from Razorpay."};
  } catch {
    revalidatePath("/admin/payments");
    return {message:"Refund status is unresolved. Use the existing refund record to retry.",error:true};
  }
}
