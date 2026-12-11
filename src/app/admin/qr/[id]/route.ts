import QRCode from "qrcode";
import {appUrl} from "@/lib/config";
import {db,staff} from "@/lib/db";
import {uuid} from "@/lib/stay";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const property=new URL(request.url).searchParams.get("property");
  if (!uuid.safeParse(id).success || !uuid.safeParse(property).success) return new Response(null,{status:404});
  await staff(property!,["owner","manager"]);
  const {data}=await db().from("guest_qr_codes").select("id").eq("id",id).eq("property_id",property).is("revoked_at",null).maybeSingle();
  if (!data) return new Response(null,{status:404});
  const png=await QRCode.toBuffer(new URL("/stay/"+id,appUrl).href,{width:850,margin:4,errorCorrectionLevel:"M"});
  return new Response(new Blob([new Uint8Array(png)]),{headers:{"Content-Type":"image/png",
    "Content-Disposition":'attachment; filename="aho-guest-qr-'+id+'.png"',"Cache-Control":"private, no-store"}});
}
