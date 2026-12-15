import {z} from "zod";
import {db} from "@/lib/db";
import {verifies} from "@/lib/razorpay";
import {supabaseConfigured} from "@/lib/config";

const token=z.string().min(1).max(100).regex(/^[A-Za-z0-9 ._:/-]+$/);
const payload=z.discriminatedUnion("action",[
  z.object({action:z.literal("reserve"),event:token,reference:token,room:token,start:z.iso.date(),end:z.iso.date(),guest:z.string().trim().min(1).max(150)}),
  z.object({action:z.literal("cancel"),event:token,reference:token})
]);
export async function POST(request:Request,{params}:{params:Promise<{channel:string}>}) {
  const {channel}=await params;
  const secret=process.env.OTA_WEBHOOK_SECRET;
  if (!secret || process.env.OTA_IMPORT_ENABLED!=="true" || !supabaseConfigured) return new Response(null,{status:503});
  if (!z.uuid().safeParse(channel).success) return new Response(null,{status:404});
  const timestamp=request.headers.get("x-aho-timestamp") || "";
  if (!/^\d{10}$/.test(timestamp) || Math.abs(Date.now()/1000-Number(timestamp))>300) return new Response(null,{status:401});
  if (Number(request.headers.get("content-length"))>32768) return new Response(null,{status:413});
  const body=await request.text();
  if (body.length>32768) return new Response(null,{status:413});
  if (!verifies(channel+"."+timestamp+"."+body,request.headers.get("x-aho-signature")||"",secret)) return new Response(null,{status:401});
  let parsed:unknown;
  try {parsed=JSON.parse(body);} catch {return new Response(null,{status:400});}
  const result=payload.safeParse(parsed);
  if (!result.success) return new Response(null,{status:400});
  const event=result.data;
  if (event.action==="reserve" && (Date.parse(event.end)-Date.parse(event.start)<86400000 ||
      Date.parse(event.end)-Date.parse(event.start)>365*86400000)) return new Response(null,{status:400});
  const {data,error}=await db().rpc("import_ota_event",{p_channel:channel,p_event:event.event,p_key:event.reference,p_action:event.action,
    p_mapping:event.action==="reserve"?event.room:null,p_start:event.action==="reserve"?event.start:null,p_end:event.action==="reserve"?event.end:null,
    p_guest:event.action==="reserve"?event.guest:null});
  if (error) return new Response(null,{status:503});
  const status=data==="disabled"?404:["conflict","unmapped"].includes(data)?409:200;
  return Response.json({status:data},{status});
}
