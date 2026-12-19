import {staff} from "@/lib/db";
import {Page} from "@/components/site";
import {DisplayName} from "@/components/display-name";
import {AdminNav} from "../nav";

export const dynamic="force-dynamic";

export default async function AdminProfile() {
  const {user,assignments:[assignment]}=await staff();
  const name=user.user_metadata?.display_name;
  return <Page eyebrow="Management portal" title="Admin profile" intro={user.email}>
    <AdminNav property={assignment.property_id} role={assignment.role}/>
    <p>Role: {assignment.role.replaceAll("_"," ")}. This session has passed multifactor authentication.</p>
    <DisplayName value={typeof name==="string"?name:""}/>
  </Page>;
}
