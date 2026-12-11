"use client";

import {useActionState,useState} from "react";
import {ArrowUpRight} from "lucide-react";
import {authenticate,enquiry,holdBooking,passwordReset,type FormState} from "@/app/actions";
import type {StaySearch,Unit} from "@/lib/stay";
import {money} from "@/lib/stay";

const initial:FormState={message:""};
export function Status({state}:{state:FormState}) {
  return state.message ? <p className={"status "+(state.error?"error":"")} role={state.error?"alert":"status"}>{state.message}</p>:null;
}
export function EnquiryForm({property,kind}:{property:string;kind:"newsletter"|"event"|"contact"}) {
  const [state,action,pending]=useActionState(enquiry,initial);
  return <form action={action} className="form-stack narrow">
    <input type="hidden" name="kind" value={kind}/><input type="hidden" name="property" value={property}/>
    {kind!=="newsletter" && <label>Your name<input name="name" autoComplete="name" maxLength={150} required/></label>}
    <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
    {kind==="event" && <div className="form-row"><label>Preferred date<input name="event_date" type="date" required/></label>
      <label>Number of guests<input name="guest_count" type="number" min="1" max="10000" required/></label></div>}
    {kind==="newsletter" ? <label className="check"><input type="checkbox" name="consent" required/> Email me news and offers from AHO Havens.</label> :
      <label>{kind==="event"?"Event details and accommodation needs":"How can we help?"}<textarea name="message" minLength={10} maxLength={3000} required/></label>}
    <button className="button" disabled={pending}>{kind==="newsletter"?"Subscribe":"Send enquiry"} <ArrowUpRight size={14}/></button><Status state={state}/>
  </form>;
}
export function AuthForm({mode}:{mode:"login"|"register"|"recover"|"reset"}) {
  const [state,action,pending]=useActionState(mode==="reset"?passwordReset:authenticate,initial);
  return <form action={action} className="form-stack narrow">
    <input type="hidden" name="mode" value={mode}/>
    {mode!=="reset" && <label>Email address<input type="email" name="email" autoComplete="email" required/></label>}
    {mode!=="recover" && <label>{mode==="reset"?"New password":"Password"}<input type="password" name="password"
      autoComplete={mode==="login"?"current-password":"new-password"} minLength={mode==="login"?1:12} maxLength={128} required/></label>}
    <button className="button" disabled={pending}>{({login:"Sign in",register:"Create account",recover:"Send reset link",reset:"Update password"})[mode]}</button><Status state={state}/>
  </form>;
}
export function HoldForm({search,units,total,advance,coupon,policySignature}:{search:StaySearch;units:Unit[];total:number;advance:number|null;coupon?:string;policySignature:string}) {
  const [state,action,pending]=useActionState(holdBooking,initial);
  const [plan,setPlan]=useState("full");
  return <form action={action} className="form-stack narrow">
    {Object.entries(search).map(([name,value])=><input key={name} type="hidden" name={name} value={value}/>)}
    <input type="hidden" name="units" value={JSON.stringify(units)}/><input type="hidden" name="expected" value={total}/>
    <input type="hidden" name="coupon" value={coupon||""}/><input type="hidden" name="policies" value={JSON.stringify(policySignature)}/>
    <label>Full name<input name="name" autoComplete="name" maxLength={150} required/></label>
    <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
    <input type="hidden" name="due" value={plan==="partial" && advance ? advance : total}/>
    <label>Pay now<select name="plan" value={plan} onChange={event=>setPlan(event.target.value)}><option value="full">Full payment ({money(total)})</option>
      {advance && total-advance>=100 ? <option value="partial">Advance ({money(advance)})</option> : null}</select></label>
    <label className="check"><input type="checkbox" name="accept" required/> I accept the booking policies listed above.</label>
    <button className="button" disabled={pending}>Hold stay and continue to payment</button><Status state={state}/>
  </form>;
}
