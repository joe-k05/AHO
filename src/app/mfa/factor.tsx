"use client";
import {useState} from "react";
import {enrollFactor,verifyFactor} from "./actions";

export function Factor({id}:{id?:string}) {
  const [enrollment,setEnrollment]=useState<Awaited<ReturnType<typeof enrollFactor>>>(null);
  const [status,setStatus]=useState("");
  const [pending,setPending]=useState(false);
  const active=id||enrollment?.id;
  return <div className="narrow">
    {!active && <button className="button" disabled={pending} onClick={async ()=>{
      setPending(true);
      const result=await enrollFactor().catch(()=>null);
      setEnrollment(result);setStatus(result?"":"Could not set up an authenticator.");setPending(false);
    }}>Set up authenticator</button>}
    {enrollment && <div className="panel"><p>Scan this code in your authenticator app, or enter the setup key.</p>
      {/* Supabase generates the TOTP QR image. The browser treats SVG used as an image as inert. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img width="180" height="180" src={enrollment.qr} alt="Authenticator setup QR code"/><code>{enrollment.secret}</code></div>}
    {active && <form className="form-stack" action={async form=>{
      setPending(true);
      const ok=await verifyFactor(active,String(form.get("code")));
      if (!ok) setStatus("The code could not be verified. Try the current code.");
      setPending(false);
    }}><label>Authenticator code<input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required/></label>
    <button className="button" disabled={pending}>Verify</button></form>}
    <p role="status">{status}</p>
  </div>;
}
