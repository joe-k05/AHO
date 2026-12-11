"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {currentUser,db,throttle} from "@/lib/db";
import type {FormState} from "@/app/actions";

export async function rewardsAction(_:FormState,form:FormData):Promise<FormState> {
  const user=await currentUser(), property=z.uuid().safeParse(form.get("property"));
  if (!user || !property.success || !await throttle("rewards",20)) return {message:"Please sign in or try again later.",error:true};
  const client=db();
  let status:FormState;
  if (form.get("command")==="join") {
    const code=z.string().trim().max(32).safeParse(String(form.get("referral")||""));
    if (!code.success) return {message:"Enter a valid referral code.",error:true};
    const {data,error}=await client.rpc("enroll_loyalty",{p_property:property.data,p_user:user.id,p_referral:code.data||null});
    status=error || data!==true ? {message:"Could not join with these details.",error:true}:{message:"Membership active."};
  } else {
    const key=z.uuid().safeParse(form.get("key"));
    if (!key.success) return {message:"This reward request is invalid.",error:true};
    const {data,error}=await client.rpc("redeem_loyalty",{p_property:property.data,p_user:user.id,p_operation:key.data});
    status=error || !data ? {message:"This reward is unavailable or there are insufficient points.",error:true}:{message:"Your booking code is "+data+"."};
  }
  revalidatePath("/account/rewards");
  return status;
}
