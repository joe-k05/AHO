import {createServerClient} from "@supabase/ssr";
import {NextRequest,NextResponse} from "next/server";

export async function proxy(request:NextRequest) {
  let response=NextResponse.next({request});
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;
  const client=createServerClient(url,key,{
    cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll:(items)=>{
        for (const {name,value} of items) request.cookies.set(name,value);
        response=NextResponse.next({request});
        for (const {name,value,options} of items) response.cookies.set(name,value,options);
      }
    }
  });
  await client.auth.getClaims();
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
export const config={matcher:["/account/:path*","/admin/:path*","/mfa","/booking/:path*","/login","/reset","/checkout","/api/payments/:path*"]};
