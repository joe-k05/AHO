import {timingSafeEqual} from "node:crypto";
import {db,hash} from "@/lib/db";
import {sendQueuedEmails} from "@/lib/email";
import {supabaseConfigured} from "@/lib/config";

export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  if (!secret || !supabaseConfigured) return new Response(null,{status:503});
  const provided=request.headers.get("authorization")||"";
  if (!timingSafeEqual(Buffer.from(hash(provided)),Buffer.from(hash("Bearer "+secret)))) return new Response(null,{status:401});
  const {data,error}=await db().rpc("expire_holds");
  const email=error?null:await sendQueuedEmails();
  return Response.json(error?{status:"failed"}:{releasedAllocations:data,email},{status:error?503:200});
}
