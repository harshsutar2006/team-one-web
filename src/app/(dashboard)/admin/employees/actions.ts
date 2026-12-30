"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { companyContext, manageable, requireStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

export type EmployeeState = { error?: string; values?: Record<string, string> };

const optionalId = z.union([z.literal(""), z.guid()]).transform((v) => v || null);
const schema = z.object({
  full_name: z.string().trim().min(2, "Enter the full name."),
  role: z.enum(["admin", "hr", "manager", "employee"]),
  phone: z.string().trim().transform((v) => v || null),
  employee_id: z.string().trim().transform((v) => v || null),
  joining_date: z.iso.date("Choose the joining date."),
  department_id: optionalId,
  designation_id: optionalId,
  team_id: optionalId,
});

export async function saveEmployee(_: EmployeeState, form: FormData): Promise<EmployeeState> {
  const me = await requireStaff();
  const values = Object.fromEntries([...form].map(([k, v]) => [k, String(v)]));
  const fail = (error: string) => ({ error, values: { ...values, password: "" } });
  const parsed = schema.safeParse(values);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (!manageable(me.role).includes(parsed.data.role)) return fail("You cannot assign that role.");

  const admin = createAdminClient();
  let id = values.id;
  let orgId: string;

  if (id) {
    const { data: target } = await admin.from("profiles").select("role, organization_id").eq("id", id).maybeSingle();
    if (!target?.organization_id || id === me.id || !manageable(me.role).includes(target.role)
      || (me.role !== "super_admin" && target.organization_id !== me.organization_id)) return fail("You cannot edit this person.");
    orgId = target.organization_id;
    const { error } = await admin.from("profiles").update(parsed.data).eq("id", id);
    if (error) return fail(error.code === "23505" ? "That employee ID is already used." : error.message);
  } else {
    orgId = (await companyContext(me, values.org)).orgId;
    const email = z.email().safeParse(values.email?.trim().toLowerCase());
    if (!orgId || !email.success) return fail("Enter a valid email address.");
    if (values.password && values.password.length < 8) return fail("The password needs 8 or more characters.");
    const { data, error } = await admin.auth.admin.createUser({
      email: email.data, email_confirm: true, password: values.password || undefined,
    });
    if (error) return fail(error.message);
    id = data.user.id;
    const insert = await admin.from("profiles").insert({ ...parsed.data, id, email: email.data, organization_id: orgId });
    if (insert.error) {
      await admin.auth.admin.deleteUser(id);
      return fail(insert.error.code === "23505" ? "That email or employee ID is already used." : insert.error.message);
    }
  }
  await admin.from("activity_logs").insert({
    organization_id: orgId, actor_id: me.id, action: values.id ? "update" : "create", entity: "employee", entity_id: id,
  });
  revalidatePath("/admin/employees");
  redirect(`/admin/employees?org=${orgId}`);
}

export async function setActive(form: FormData) {
  const me = await requireStaff();
  const id = String(form.get("id"));
  const active = form.get("active") === "true";
  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("role, organization_id").eq("id", id).maybeSingle();
  if (!target || id === me.id || !manageable(me.role).includes(target.role)
    || (me.role !== "super_admin" && target.organization_id !== me.organization_id)) throw new Error("Not allowed");

  // Blocks (or restores) sign-in, then updates the profile that the access rules check.
  const auth = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (auth.error) throw new Error(auth.error.message);
  const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", id);
  if (error) throw new Error(error.message);
  await admin.from("activity_logs").insert({
    organization_id: target.organization_id, actor_id: me.id, action: active ? "activate" : "deactivate", entity: "employee", entity_id: id,
  });
  revalidatePath("/admin/employees");
}
