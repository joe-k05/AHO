import "server-only";
import {cache} from "react";
export {safeImage} from "./photographs";
import {db} from "./db";
import {supabaseConfigured} from "./config";

export const policySlugs = ["terms","privacy","cancellation","refunds","check-in","payment","house-rules","pets"] as const;
export const publicBrand = cache(async () => {
  const fallback = {tagline:"A world away. A place within.",logo_url:null,forest:"#243D30",ivory:"#F5F0E6"};
  if (!supabaseConfigured) return fallback;
  const {data} = await db().from("brand_settings").select("tagline,logo_url,forest,ivory").limit(1).maybeSingle();
  return data || fallback;
});
export const properties = cache(async () => {
  if (!supabaseConfigured) return [];
  const {data} = await db().from("properties").select("id,name,slug,locality,description,contact_email,contact_phone,whatsapp,latitude,longitude,booking_enabled")
    .eq("published",true).order("name");
  return data || [];
});
export const houses = cache(async () => {
  const ids = (await properties()).map(p=>p.id);
  if (!ids.length) return [];
  const {data} = await db().from("houses").select("id,name,slug,property_id,description,image_url,rules,capacity,bathroom_count,rate_paise,whole_booking,room_booking")
    .in("property_id",ids).eq("published",true).eq("out_of_service",false).order("name");
  return data || [];
});
export const amenities = cache(async () => {
  if (!supabaseConfigured) return [{name:"Garden",description:"Tree-lined paths and shaded outdoor corners."}];
  const {data:eligible} = await db().from("properties").select("id").eq("published",true);
  if (!eligible?.length) return [];
  const {data} = await db().from("amenities").select("name,description,amenity_locations!inner(available,house_id,bedroom_id)")
    .in("amenity_locations.property_id",eligible.map(property=>property.id))
    .eq("amenity_locations.available",true).is("amenity_locations.house_id",null).is("amenity_locations.bedroom_id",null).order("name");
  return data || [];
});
export async function unitAmenities(property:string,scope:"house"|"bedroom",unit:string) {
  const column=scope==="house"?"house_id":"bedroom_id";
  const {data}=await db().from("amenity_locations").select("chargeable,amenities!inner(name)")
    .eq("property_id",property).eq(column,unit).eq("available",true);
  const rows=(data || []) as unknown as {chargeable:boolean|null;amenities:{name:string}}[];
  return rows.map(item=>({name:item.amenities.name,chargeable:item.chargeable})).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function publicContent(slug:string,locale="en") {
  const current = (await properties())[0];
  if (!current) return null;
  const {data} = await db().from("cms_entries").select("title,body,image_url,locale").eq("property_id",current.id)
    .eq("slug",slug).eq("published",true).in("locale",[locale,"en"]);
  return data?.find(row=>row.locale===locale) || data?.[0] || null;
}
export async function bookingPolicies(property:string):Promise<Record<string,{title:string;body:string;revision:number}>|null> {
  const {data,error} = await db().from("cms_entries").select("slug,title,body,revision").eq("property_id",property).eq("published",true)
    .eq("locale","en").in("slug",policySlugs);
  if (error || data.length!==policySlugs.length) return null;
  return Object.fromEntries(data.map(({slug,...policy})=>[slug,policy]));
}

export async function publishedReviews() {
  const ids=(await properties()).map(property=>property.id);
  if (!ids.length) return [];
  const {data}=await db().from("reviews").select("id,rating,body,owner_response")
    .in("property_id",ids).eq("moderation","published").order("created_at",{ascending:false}).limit(3);
  return data || [];
}
