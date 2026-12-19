import {z} from "zod";
import {Page} from "@/components/site";
import {PhotoGallery} from "@/components/photo-gallery";
import {photographs} from "@/lib/photographs";
import {staff} from "@/lib/db";
import {AdminNav} from "../nav";

export default async function Images({searchParams}:{searchParams:Promise<{property?:string}>}) {
  const {property}=await searchParams;
  const {assignments:[assignment]}=await staff(z.uuid().safeParse(property).data,["owner","manager","marketing"]);
  return <Page eyebrow="Management portal" title="Image library" intro="Use an asset path in the photo field of a page or accommodation listing.">
    <AdminNav property={assignment.property_id} role={assignment.role}/>
    <details className="portal-panel"><summary>Image paths and sources</summary>
      <ul>{photographs.map(photo=><li key={photo.path}><code>{photo.path}</code> · {photo.alt}</li>)}</ul>
    </details>
    <PhotoGallery photos={photographs} label="Approved property images"/>
  </Page>;
}
