import {SaveHaven} from "@/components/saved-havens";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Page} from "@/components/site";
import {PhotoGallery} from "@/components/photo-gallery";
import {housePreviews,photographs} from "@/lib/photographs";
import {properties} from "@/lib/public";

export async function generateMetadata({params}:{params:Promise<{house:string}>}) {
  const {house}=await params;
  const preview=housePreviews.find(item=>item.id===house);
  return preview?{title:preview.name+" photographic preview",description:preview.description,alternates:{canonical:"/havens/preview/"+preview.id}}:{};
}
export default async function HousePreview({params}:{params:Promise<{house:string}>}) {
  const {house}=await params;
  const preview=housePreviews.find(item=>item.id===house);
  if (!preview) notFound();
  const photos=[preview.cover,...photographs.filter(photo=>photo.house===preview.id && photo.path!==preview.cover.path)];
  const [property]=await properties();
  return <Page eyebrow="Accommodation preview" title={preview.name} intro={preview.description}>
    <div className="preview-intro"><Link href="/havens">All havens</Link>
      <p>Photographic preview. Rates and availability appear once this house has a published listing.</p>
      {property && <Link className="text-link" href="/contact">Enquire about a stay</Link>}
    </div>
    <SaveHaven href={"/havens/preview/"+preview.id} name={preview.name}/>
    <PhotoGallery photos={photos} label={preview.name+" photographs"}/>
  </Page>;
}
