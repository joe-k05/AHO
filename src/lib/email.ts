import "server-only";
import {createHmac} from "node:crypto";
import {db,hash} from "./db";
import {appUrl} from "./config";
import {money} from "./stay";

export async function sendQueuedEmails() {
  const key=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM,tokenKey=process.env.BOOKING_LINK_SECRET;
  if (!key || !from || !tokenKey || process.env.RESEND_TRANSACTIONAL_ENABLED!=="true") return {sent:0,failed:0};
  const client=db();
  const {data,error}=await client.rpc("claim_email_jobs",{p_limit:5});
  if (error) return {sent:0,failed:1};
  const results=await Promise.all((data as {id:string;reservation_id:string;attempts:number}[]).map(async job=>{
    try {
      const {data:stay}=await client.from("reservations").select("id,status,created_at,guest_email,stay,total_paise,due_now_paise").eq("id",job.reservation_id).single();
      if (!stay || !stay.guest_email || !["confirmed","checked_in","checked_out"].includes(stay.status)) {
        await client.from("email_jobs").update({state:"failed"}).eq("id",job.id).eq("attempts",job.attempts);
        return false;
      }
      const access=createHmac("sha256",tokenKey).update("confirmation:"+job.id).digest("base64url");
      const {error:linkError}=await client.from("booking_access_links").upsert({reservation_id:stay.id,token_hash:hash(access),
        expires_at:new Date(Date.now()+7*86400000).toISOString()},{onConflict:"reservation_id",ignoreDuplicates:true});
      if (linkError) throw linkError;
      const url=new URL("/access/"+stay.id,appUrl);
      url.hash=access;
      const response=await fetch("https://api.resend.com/emails",{
        method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"booking/"+job.id},
        body:JSON.stringify({from,to:[stay.guest_email],subject:"Your AHO Havens reservation",
          text:"Your stay is confirmed.\nBooking reference "+stay.id+"\nReservation total "+money(stay.total_paise)+
          "\nOpen your reservation using this one-time link:\n"+url.href}),
        signal:AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error("Mail unavailable");
      const provider=await response.json();
      if (typeof provider.id!=="string") throw new Error("Unexpected mail response");
      const {error:saveError}=await client.from("email_jobs").update({state:"sent",provider_id:provider.id}).eq("id",job.id).eq("attempts",job.attempts);
      return !saveError;
    } catch {
      await client.from("email_jobs").update({state:job.attempts>=5?"failed":"queued",
        available_at:new Date(Date.now()+60000*Math.pow(2,job.attempts)).toISOString()}).eq("id",job.id).eq("attempts",job.attempts);
      return false;
    }
  }));
  return {sent:results.filter(Boolean).length,failed:results.filter(result=>!result).length};
}
