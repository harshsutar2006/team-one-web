"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { companyContext } from "@/lib/staff";

export async function changeGroup(form: FormData) {
  const me = await requireUser();
  const { db, orgId } = await companyContext(me, String(form.get("org")));
  const intent = String(form.get("intent"));
  const groupId = String(form.get("group_id") ?? "");
  const userId = String(form.get("user_id") ?? "");
  const back = (error?: string) => redirect(`/groups?org=${orgId}${error ? `&error=${encodeURIComponent(error)}` : ""}`);

  // The database access rules decide who may do each of these.
  let error;
  if (intent === "create") {
    const parsed = z.object({
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(300),
      group_type: z.enum(["department", "project"]),
      department_id: z.union([z.literal(""), z.guid()]).transform((v) => v || null),
    }).safeParse(Object.fromEntries(form));
    if (!parsed.success) back("Enter a group name.");
    const row = parsed.data!;
    if (row.group_type === "department" && !row.department_id) back("Choose the department.");
    const created = await db.from("groups").insert({ ...row, organization_id: orgId, created_by: me.id }).select("id").single();
    error = created.error;
    if (created.data) {
      let ids: string[] = [];
      if (row.group_type === "department") {
        const people = await db.from("profiles").select("id").eq("organization_id", orgId)
          .eq("department_id", row.department_id!).eq("is_active", true);
        ids = (people.data ?? []).map((p) => p.id);
      }
      if (me.organization_id && !ids.includes(me.id)) ids.push(me.id);
      if (ids.length) {
        ({ error } = await db.from("group_members").insert(ids.map((id) => ({
          group_id: created.data.id, user_id: id, role: id === me.id ? "admin" as const : "member" as const,
        }))));
      }
    }
  } else if (intent === "add") {
    if (!userId) back("Choose a person.");
    ({ error } = await db.from("group_members").insert({ group_id: groupId, user_id: userId }));
  } else if (intent === "remove") {
    ({ error } = await db.from("group_members").delete().eq("group_id", groupId).eq("user_id", userId));
  } else if (intent === "admin" || intent === "member") {
    ({ error } = await db.from("group_members").update({ role: intent }).eq("group_id", groupId).eq("user_id", userId));
  } else if (intent === "delete") {
    ({ error } = await db.from("groups").delete().eq("id", groupId));
  }
  if (error) back(error.code === "23505" ? "Already a member." : "Could not save the change.");
  revalidatePath("/groups");
  back();
}
