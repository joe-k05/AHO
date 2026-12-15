"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {randomBytes} from "node:crypto";
import {appUrl,supabaseConfigured} from "@/lib/config";
import {db,throttle,hash} from "@/lib/db";
import {uuid} from "@/lib/stay";
export async function acceptAccess(id:string,token:string) {
  if (!supabaseConfigured || !uuid.safeParse(id).success || !/^[A-Za-z0-9_-]{43}$/.test(token) || !await throttle("guest-access",15)) return false;
  const next=randomBytes(32).toString("base64url");
  const {data}=await db().rpc("exchange_guest_access",{p_reservation:id,p_token:hash(token),p_new_hash:hash(next)});
  if (!data) return false;
  (await cookies()).set("stay-"+id,next,{httpOnly:true,sameSite:"lax",secure:new URL(appUrl).protocol==="https:",path:"/",maxAge:60*60*24*30});
  redirect("/booking/"+id);
}
