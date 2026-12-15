import {NextRequest,NextResponse} from "next/server";
import {appUrl,supabaseConfigured} from "@/lib/config";
import {session} from "@/lib/db";

export async function GET(request:NextRequest) {
  const code=request.nextUrl.searchParams.get("code");
  const recovery=request.nextUrl.searchParams.get("mode")==="recover";
  if (code && supabaseConfigured) {
    const {error}=await (await session()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(recovery?"/reset":"/account",appUrl));
  }
  return NextResponse.redirect(new URL("/login?problem=link",appUrl));
}
