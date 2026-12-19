"use server";

import {z} from "zod";
import {redirect} from "next/navigation";
import {cookies} from "next/headers";
import {randomBytes} from "node:crypto";
import {appUrl,paymentConfig,supabaseConfigured} from "@/lib/config";
import {currentUser,db,hash,session,throttle} from "@/lib/db";
import {bookingPolicies} from "@/lib/public";
import {quoteArguments} from "@/lib/booking";
import {searchInput,selectionInput} from "@/lib/stay";

export type FormState={message:string;error?:boolean};
const fail=(message:string):FormState=>({message,error:true});
const email=z.email().max(254).transform(s=>s.toLowerCase());
const line=z.string().trim().min(1).max(150);

export async function enquiry(_:FormState,form:FormData):Promise<FormState> {
  if (!supabaseConfigured) return fail("Online enquiries are unavailable.");
  const parsed=z.object({property:z.uuid(),kind:z.enum(["contact","event","newsletter"]),email,
    name:line.optional(),message:z.string().trim().min(10).max(3000).optional(),
    event_date:z.iso.date().optional(),guest_count:z.coerce.number().int().min(1).max(10000).optional()})
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Review the form and try again.");
  const input=parsed.data;
  if (!(await throttle("enquiry",12))) return fail("Please try again later.");
  const {data:property}=await db().from("properties").select("id").eq("id",input.property).eq("published",true).maybeSingle();
  if (!property) return fail("Online enquiries are unavailable for this property.");
  if (input.kind==="newsletter") {
    if (form.get("consent")!=="on") return fail("Consent is required to subscribe.");
    const {error}=await db().from("subscribers").upsert({property_id:input.property,email:input.email,unsubscribed_at:null,consent_at:new Date().toISOString()});
    return error ? fail("The subscription could not be saved.") : {message:"You’re subscribed."};
  }
  if (!input.name || !input.message || (input.kind==="event" && (!input.event_date || !input.guest_count))) return fail("Complete all required fields.");
  const user=await currentUser();
  const guestLink=user?.email_confirmed_at && user.email?.toLowerCase()===input.email ? {guest_user_id:user.id}: {};
  const {error}=await db().from("enquiries").insert({property_id:input.property,kind:input.kind,email:input.email,...guestLink,
    name:input.name,message:input.message,event_date:input.event_date,guest_count:input.guest_count});
  return error ? fail("The enquiry could not be saved. Please try again.") : {message:"Your enquiry has been received."};
}

export async function authenticate(_:FormState,form:FormData):Promise<FormState> {
  if (!supabaseConfigured) return fail("Guest accounts are currently unavailable.");
  const mode=form.get("mode");
  const parsed=email.safeParse(form.get("email"));
  if (!parsed.success || !["login","register","recover"].includes(String(mode))) return fail("Enter a valid email address.");
  if (!(await throttle("auth",25))) return fail("Please try again later.");
  const client=await session();
  if (mode==="recover") {
    const {error}=await client.auth.resetPasswordForEmail(parsed.data,{redirectTo:appUrl+"/auth/callback?mode=recover"});
    if (error && error.status!==400) return fail("The reset request could not be sent. Try again later.");
    return {message:"If this email has an account, you’ll receive password reset instructions."};
  }
  const password=z.string().min(mode==="register"?12:1).max(128).safeParse(form.get("password"));
  if (!password.success) return fail(mode==="register"?"Use at least 12 characters.":"Enter your password.");
  if (mode==="register") {
    const {error}=await client.auth.signUp({email:parsed.data,password:password.data,options:{emailRedirectTo:appUrl+"/auth/callback"}});
    return error ? fail("Registration could not be completed. Please try again.") : {message:"Check your email for the confirmation link."};
  }
  const {error}=await client.auth.signInWithPassword({email:parsed.data,password:password.data});
  if (error) return fail("Sign-in failed. Check your credentials and confirm your email.");
  redirect("/account");
}

export async function passwordReset(_:FormState,form:FormData):Promise<FormState> {
  const password=z.string().min(12).max(128).safeParse(form.get("password"));
  if (!password.success) return fail("Use at least 12 characters.");
  if (!(await currentUser())) return fail("Open a valid password reset link first.");
  const {error}=await (await session()).auth.updateUser({password:password.data});
  if (error) return fail("The password could not be updated.");
  redirect("/account");
}

export async function logout() {
  if (supabaseConfigured) await (await session()).auth.signOut();
  redirect("/");
}

export async function holdBooking(_:FormState,form:FormData):Promise<FormState> {
  if (!supabaseConfigured || !paymentConfig()) return fail("Online payments are unavailable.");
  if (!(await throttle("hold",15))) return fail("Please try again later.");
  const search=searchInput.safeParse(Object.fromEntries(form));
  let selection:unknown;
  let submittedPolicy:unknown;
  try {
    selection=JSON.parse(String(form.get("units")));
    submittedPolicy=JSON.parse(String(form.get("policies")));
  } catch { return fail("Choose valid accommodation and review the applicable policies."); }
  const units=selectionInput.safeParse(selection);
  const contact=z.object({name:line,email,expected:z.coerce.number().int().positive(),due:z.coerce.number().int().positive(),plan:z.enum(["full","partial"])}).safeParse(Object.fromEntries(form));
  if (!search.success || !units.success || !contact.success || form.get("accept")!=="on") return fail("Complete checkout and accept the booking policies.");
  const user=await currentUser();
  const policy=await bookingPolicies(search.data.property);
  if (!policy || hash(JSON.stringify(Object.entries(policy).sort()))!==submittedPolicy) return fail("The policies have changed. Reload checkout and review them again.");
  const token=randomBytes(32).toString("base64url");
  const {data,error}=await db().rpc("create_reviewed_booking",{...quoteArguments(search.data,units.data),p_name:contact.data.name,p_email:contact.data.email,
    p_user:user?.id ?? null,p_access_hash:hash(token),p_partial:contact.data.plan==="partial",
    p_expected:contact.data.expected,p_due:contact.data.due,p_policy:policy,p_code:z.string().max(30).safeParse(form.get("coupon")).data || null});
  if (error || !data) return fail("The hold could not be created. Check availability and pricing again.");
  (await cookies()).set("stay-"+data,token,{httpOnly:true,sameSite:"lax",secure:new URL(appUrl).protocol==="https:",path:"/",maxAge:60*60*24*30});
  redirect("/booking/"+data);
}
