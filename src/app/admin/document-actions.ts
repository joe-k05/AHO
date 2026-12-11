"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {db,staff} from "@/lib/db";
import type {FormState} from "@/app/actions";

export async function issueDocument(_:FormState,form:FormData):Promise<FormState> {
  const input=z.object({property:z.uuid(),id:z.uuid(),document:z.enum(["pro_forma","tax_invoice","credit_note"]),
    treatment:z.enum(["cgst_sgst","igst","no_tax"]).optional(),sac:z.string().trim().max(12).optional(),
    place:z.string().trim().max(150).optional(),address:z.string().trim().max(500).optional(),gstin:z.string().trim().max(30).optional()})
    .safeParse(Object.fromEntries(form));
  if (!input.success || form.get("approve")!=="on") return {message:"Review and approve the document details.",error:true};
  const value=input.data;
  const {user}=await staff(value.property,["owner","accountant"]);
  const result=value.document==="credit_note"
    ? await db().rpc("issue_refund_record",{p_property:value.property,p_refund:value.id,p_actor:user.id})
    : await db().rpc("issue_accommodation_document",{p_property:value.property,p_booking:value.id,p_type:value.document,
      p_treatment:value.treatment || "no_tax",p_sac:value.sac || null,p_place:value.place || null,p_customer:value.address || null,
      p_customer_gstin:value.gstin || null,p_actor:user.id});
  if (result.error || !result.data) return {message:"Could not issue this document. Verify the reservation and billing fields.",error:true};
  revalidatePath("/admin/payments");
  return {message:"Issued document "+result.data+"."};
}
