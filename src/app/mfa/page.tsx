import {redirect} from "next/navigation";
import {Page} from "@/components/site";
import {currentUser,db,session} from "@/lib/db";
import {Factor} from "./factor";

export const metadata={title:"Staff verification",robots:{index:false,follow:false}};
export default async function Mfa() {
  const user=await currentUser();
  if (!user) redirect("/login");
  const {data:assignment}=await db().from("staff_assignments").select("role").eq("user_id",user.id).eq("active",true).limit(1).maybeSingle();
  if (!assignment) redirect("/account");
  const auth=await session();
  const {data:level}=await auth.auth.getClaims();
  if (level?.claims.aal==="aal2") redirect("/admin");
  const {data}=await auth.auth.mfa.listFactors();
  const factor=data?.totp.find(f=>f.status==="verified");
  return <Page eyebrow="Management portal" title="Verify staff access"><Factor id={factor?.id}/></Page>;
}

export const dynamic="force-dynamic";
