import "server-only";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
import {cookies, headers} from "next/headers";
import {createHash} from "node:crypto";
import {redirect} from "next/navigation";
import {supabaseConfigured} from "./config";

export function db() {
  if (!supabaseConfigured) throw new Error("Database configuration is required.");
  return createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{
    auth:{persistSession:false, autoRefreshToken:false}
  });
}

export async function session() {
  const jar = await cookies();
  return createServerClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{
    cookies:{
      getAll: () => jar.getAll(),
      setAll: updates => {
        try { for (const {name,value,options} of updates) jar.set(name,value,options); }
        catch { /* Server Components have a read-only cookie store. */ }
      }
    }
  });
}

export async function currentUser() {
  if (!supabaseConfigured) return null;
  const {data} = await (await session()).auth.getUser();
  return data.user;
}

export const hash = (value:string) => createHash("sha256").update(value).digest("hex");

export async function throttle(scope:string,limit:number) {
  const request = await headers();
  const ip = request.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const {data,error} = await db().rpc("rate_limit",{p_scope:scope,p_bucket:hash(ip),p_max:limit});
  return !error && data === true;
}

export async function staff(propertyId?:string, permitted?:string[]) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const auth = await session();
  const {data: assurance} = await auth.auth.getClaims();
  let query = db().from("staff_assignments").select("property_id,role,properties(id,name,organisation_id)").eq("user_id",user.id).eq("active",true);
  if (propertyId) query = query.eq("property_id",propertyId);
  if (permitted) query = query.in("role",permitted);
  const {data,error} = await query;
  if (error || !data?.length) redirect("/account");
  if (assurance?.claims.aal !== "aal2") redirect("/mfa");
  return {user,assignments:data};
}
