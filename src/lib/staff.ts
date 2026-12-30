import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export const manageable = (role: UserRole): UserRole[] =>
  role === "super_admin" ? ["admin", "hr", "manager", "employee"]
  : role === "admin" ? ["hr", "manager", "employee"]
  : role === "hr" ? ["manager", "employee"] : [];

export const requireStaff = () => requireUser(["super_admin", "admin", "hr"]);

/** The company being worked on. Only a super admin may pick one. */
export async function companyContext(user: Profile, requested?: string) {
  const db = await createClient();
  const companies = user.role === "super_admin"
    ? ((await db.from("organizations").select("id, name").order("name")).data ?? []) : [];
  const orgId = user.organization_id ?? companies.find((c) => c.id === requested)?.id ?? companies[0]?.id ?? "";
  return { db, companies, orgId };
}

export async function orgLists(db: Awaited<ReturnType<typeof createClient>>, orgId: string) {
  const [d, g, t] = await Promise.all([
    db.from("departments").select("id, name").eq("organization_id", orgId).order("name"),
    db.from("designations").select("id, title").eq("organization_id", orgId).order("title"),
    db.from("teams").select("id, name").eq("organization_id", orgId).order("name"),
  ]);
  return {
    departments: d.data ?? [], teams: t.data ?? [],
    designations: (g.data ?? []).map((x) => ({ id: x.id, name: x.title })),
  };
}
