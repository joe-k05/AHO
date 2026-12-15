"use client";
import {useActionState} from "react";
import {Status} from "@/components/forms";
import {money} from "@/lib/stay";
import {submitGuestRequest} from "./guest-actions";

export function GuestForm({id,kind,menu=[]}:{id:string;kind:"request"|"review"|"food";menu?:{id:string;name:string;rate_paise:number}[]}) {
  const [state,action,pending]=useActionState(submitGuestRequest,{message:""});
  return <form action={action} className="form-stack panel narrow">
    <input type="hidden" name="reservation" value={id}/>
    {kind!=="request" && <input type="hidden" name="kind" value={kind}/>}
    {kind==="request" && <label>Request type<select name="kind"><option value="check_in">Pre-arrival registration</option>
      <option value="cancel">Cancellation request</option><option value="housekeeping">Housekeeping</option><option value="maintenance">Maintenance</option>
      <option value="assistance">Assistance</option><option value="privacy_access">Personal data access</option><option value="privacy_delete">Personal data deletion</option></select></label>}
    {kind==="food" && <><label>Menu item<select name="item" required>{menu.map(item=><option value={item.id} key={item.id}>{item.name} · {money(item.rate_paise)}</option>)}</select></label>
      <label>Quantity<input name="quantity" type="number" min="1" max="20" defaultValue="1" required/></label></>}
    {kind==="review" && <label>Overall rating<select name="rating" required>{[5,4,3,2,1].map(rating=><option key={rating} value={rating}>{rating} of 5</option>)}</select></label>}
    <label>{kind==="review"?"Feedback":kind==="food"?"Instructions (optional)":"Details for the team"}<textarea name="note" maxLength={2000} required={kind!=="food"}/></label>
    {kind==="request" && <p>For pre-arrival registration, include your estimated arrival and accompanying guests. Keep identity documents out of this form.</p>}
    <button className="button" disabled={pending}>{kind==="review"?"Submit review":kind==="food"?"Request order":"Submit request"}</button><Status state={state}/>
  </form>;
}
