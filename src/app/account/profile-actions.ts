"use server";

import {revalidatePath} from "next/cache";
import {z} from "zod";
import {currentUser,session} from "@/lib/db";
import type {FormState} from "@/app/actions";

export async function saveDisplayName(_:FormState,form:FormData):Promise<FormState> {
  if (!await currentUser()) return {message:"Please sign in again.",error:true};
  const parsed=z.string().trim().min(1).max(100).safeParse(form.get("display_name"));
  if (!parsed.success) return {message:"Enter a display name of up to 100 characters.",error:true};
  const {error}=await (await session()).auth.updateUser({data:{display_name:parsed.data}});
  if (error) return {message:"Could not update your profile.",error:true};
  revalidatePath("/account");
  revalidatePath("/admin/profile");
  return {message:"Profile updated."};
}
