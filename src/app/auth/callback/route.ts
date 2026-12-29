import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await createClient();
  const failed = !code || (await supabase.auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(failed ? "/login" : "/", request.url));
}
