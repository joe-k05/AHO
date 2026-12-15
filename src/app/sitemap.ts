import {appUrl,indexable} from "@/lib/config";
import {houses,properties,policySlugs,publicContent} from "@/lib/public";
import type {MetadataRoute} from "next";
export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  if (!indexable) return [];
  const listed=await properties();
  const rooms=await houses();
  const policies=(await Promise.all(policySlugs.map(async slug=>await publicContent(slug)?"/policies/"+slug:null))).filter(Boolean);
  return ["","/havens","/about","/experiences","/dining","/events","/contact","/amenities","/gallery","/offers","/faq","/policies",...policies,
    ...rooms.map(h=>"/havens/"+listed.find(p=>p.id===h.property_id)!.slug+"/"+h.slug)].map(path=>({url:appUrl+path}));
}

export const dynamic="force-dynamic";
