"use client";
import {useActionState,useState} from "react";
import {Status} from "@/components/forms";
import {issueDocument} from "./document-actions";

export function DocumentForm({property,id,refund=false}:{property:string;id:string;refund?:boolean}) {
  const [status,action,pending]=useActionState(issueDocument,{message:""});
  const [type,setType]=useState("pro_forma");
  return <form action={action} className="form-stack panel">
    <input type="hidden" name="property" value={property}/><input type="hidden" name="id" value={id}/>
    {refund ? <input type="hidden" name="document" value="credit_note"/> : <>
      <label>Document type<select name="document" value={type} onChange={event=>setType(event.target.value)}>
        <option value="pro_forma">Pro forma statement</option><option value="tax_invoice">Accommodation tax invoice</option>
      </select></label>
      <label>Approved tax breakdown<select name="treatment"><option value="no_tax">No allocated GST</option>
        <option value="cgst_sgst">CGST and SGST</option><option value="igst">IGST</option></select></label>
      <label>SAC<input name="sac" maxLength={12} required={type==="tax_invoice"}/></label>
      <label>Place of supply<input name="place" maxLength={150} required={type==="tax_invoice"}/></label>
      <label>Customer billing address<textarea name="address" maxLength={500} required={type==="tax_invoice"}/></label>
      <label>Customer GSTIN, when applicable<input name="gstin" maxLength={30}/></label>
    </>}
    <label className="check"><input type="checkbox" name="approve" required/> I approve these details for permanent issuance.</label>
    <button className="button small" disabled={pending}>{refund?"Issue refund record":"Issue document"}</button><Status state={status}/>
  </form>;
}
