"use client";

import {useActionState} from "react";
import {saveDisplayName} from "@/app/account/profile-actions";

export function DisplayName({value}:{value:string}) {
  const [result,action,pending]=useActionState(saveDisplayName,{message:""});
  return <form action={action} className="form-stack portal-panel">
    <label>Display name<input name="display_name" autoComplete="name" defaultValue={value} required maxLength={100}/></label>
    <button type="submit" className="button small" disabled={pending}>{pending?"Saving…":"Save profile"}</button>
    {result.message && <p role={result.error?"alert":"status"}>{result.message}</p>}
  </form>;
}
