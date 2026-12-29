import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isOtpSession } from "@/lib/routes";
import type { UserRole } from "@/types/database";

export async function getCurrentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims || !isOtpSession(claims.amr)) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle();
  return profile?.is_active ? profile : null;
}

export async function requireUser(roles?: UserRole[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=access");
  if (roles && !roles.includes(user.role)) redirect("/");
  return user;
}
