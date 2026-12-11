import "server-only";
import {z} from "zod";
import {db} from "./db";

export const gatewayRefund=z.object({id:z.string().regex(/^rfnd_[A-Za-z0-9]+$/),payment_id:z.string().regex(/^pay_[A-Za-z0-9]+$/),
  amount:z.number().int().positive(),currency:z.string().length(3),status:z.enum(["pending","processed","failed"]),receipt:z.uuid()});

export async function recordRefund(value:unknown) {
  const result=gatewayRefund.safeParse(value);
  if (!result.success) return false;
  const refund=result.data;
  const {error}=await db().rpc("settle_refund",{p_key:refund.receipt,p_refund:refund.id,p_payment:refund.payment_id,
    p_amount:refund.amount,p_currency:refund.currency,p_state:refund.status});
  return !error;
}
