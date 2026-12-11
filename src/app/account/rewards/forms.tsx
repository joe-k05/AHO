"use client";
import {useActionState} from "react";
import {Status} from "@/components/forms";
import {rewardsAction} from "./actions";

export function RewardsForm({property,command,code,operation}:{property:string;command:"join"|"redeem";code?:string;operation?:string}) {
  const [state,action,pending]=useActionState(rewardsAction,{message:""});
  return <form action={action} className="form-stack panel">
    <input type="hidden" value={property} name="property"/><input type="hidden" value={command} name="command"/>
    {operation && <input type="hidden" value={operation} name="key"/>}
    {command==="join" && <label>Referral code (optional)<input name="referral" maxLength={32} defaultValue={code}/></label>}
    <button className="button small" disabled={pending}>{command==="join"?"Join programme":"Redeem points"}</button><Status state={state}/>
  </form>;
}
