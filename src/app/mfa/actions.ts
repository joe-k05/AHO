"use server";
import {redirect} from "next/navigation";
import {z} from "zod";
import {currentUser,db,session,throttle} from "@/lib/db";

async function staffSession() {
  const user=await currentUser();
  if (!user || !await throttle("mfa",30)) return null;
  const {data}=await db().from("staff_assignments").select("role").eq("user_id",user.id).eq("active",true).limit(1).maybeSingle();
  return data ? session() : null;
}
export async function enrollFactor() {
  const client=await staffSession();
  if (!client) return null;
  const {data:factors}=await client.auth.mfa.listFactors();
  const existing=factors?.totp.find(f=>f.status==="verified");
  if (existing) return null;
  // Supabase includes unverified factors in the all collection.
  for (const factor of factors?.all || []) {
    if (factor.factor_type==="totp" && factor.status==="unverified") await client.auth.mfa.unenroll({factorId:factor.id});
  }
  const {data}=await client.auth.mfa.enroll({factorType:"totp",issuer:"AHO Havens",friendlyName:"Owner and staff access"});
  return data ? {id:data.id,qr:data.totp.qr_code,secret:data.totp.secret}:null;
}
export async function verifyFactor(id:string,value:string) {
  const client=await staffSession();
  if (!client || !z.uuid().safeParse(id).success || !/^\d{6}$/.test(value)) return false;
  const {error}=await client.auth.mfa.challengeAndVerify({factorId:id,code:value});
  if (error) return false;
  redirect("/admin");
}
