import Link from "next/link";
import {publicContent} from "@/lib/public";
import {Page} from "@/components/site";
import {PhotoGallery} from "@/components/photo-gallery";
import {galleryCategories,photographs} from "@/lib/photographs";

export const metadata={title:"Gallery",description:"Photographs of AHO Havens, from shaded paths and courtyards to the interiors of AHO 5 and AHO 7.",alternates:{canonical:"/gallery"}};

export default async function Gallery({searchParams}:{searchParams:Promise<{view?:string}>}) {
  const [{view},content]=await Promise.all([searchParams,publicContent("gallery")]);
  const active=galleryCategories.find(category=>category.id===view)?.id||"all";
  const grounds=photographs.filter(photo=>photo.house===null);
  const housePhotos=photographs.filter(photo=>photo.house!==null);
  const shown=active==="all" ? [...grounds,...housePhotos] :
    active==="exterior" ? grounds : housePhotos.filter(photo=>photo.house===active);
  return <Page eyebrow="Anagalpura, Bengaluru" title={content?.title || "Around the havens"} intro={content?.body || "A look inside our houses and along the garden paths of AHO Havens."}>
    <nav className="gallery-filters" aria-label="Filter photographs">
      {galleryCategories.map(category=><Link href={category.id==="all"?"/gallery":"/gallery?view="+category.id} key={category.id}
        aria-current={active===category.id?"page":undefined}>{category.name}</Link>)}
    </nav>
    <PhotoGallery key={active} photos={shown}/>
  </Page>;
}
