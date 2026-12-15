"use client";
import {useActionState} from "react";
import {Status} from "@/components/forms";
import {submitRefund} from "./refund-actions";
export function RefundForm({property,booking,payment,operation,amount,reason}:{property:string;booking:string;payment:string;operation:string;amount?:number;reason?:string}) {
  const [status,action,pending]=useActionState(submitRefund,{message:""});
  return <form action={action} className="form-stack panel">
    <input type="hidden" name="property" value={property}/><input type="hidden" name="booking" value={booking}/>
    <input type="hidden" name="payment" value={payment}/><input type="hidden" name="key" value={operation}/>
    <label>Refund amount in paise<input name="amount" type="number" min="1" defaultValue={amount} readOnly={amount!=null} required/></label>
    <label>Reason<input name="reason" maxLength={150} defaultValue={reason} readOnly={reason!=null} required/></label>
    <label className="check"><input type="checkbox" name="approve" required/> I authorise this payment refund.</label>
    <button className="button small" disabled={pending}>{amount==null?"Request refund":"Retry or refresh refund"}</button><Status state={status}/>
  </form>;
}
