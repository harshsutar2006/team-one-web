"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { companyContext, requireStaff } from "@/lib/staff";

const name = z.string().trim().min(2, "Enter at least 2 characters.");
const optionalId = z.union([z.literal(""), z.guid()]).transform((v) => v || null);
const schemas = {
  departments: z.object({ name }),
  designations: z.object({ title: name }),
  teams: z.object({ name, department_id: optionalId, manager_id: optionalId }),
  holidays: z.object({ name, holiday_date: z.iso.date("Choose a date.") }),
};

export async function saveRecord(form: FormData) {
  const me = await requireStaff();
  const table = z.enum(["departments", "designations", "teams", "holidays"]).parse(form.get("table"));
  const { db, orgId } = await companyContext(me, String(form.get("org")));
  const path = table === "holidays" ? "/admin/holidays" : "/admin/organization";
  const back = (error?: string) => redirect(`${path}?org=${orgId}${error ? `&error=${encodeURIComponent(error)}` : ""}`);
  const id = String(form.get("id") ?? "");

  let error;
  if (form.get("intent") === "delete") {
    ({ error } = await db.from(table).delete().eq("id", id).eq("organization_id", orgId));
  } else {
    const parsed = schemas[table].safeParse(Object.fromEntries(form));
    if (!parsed.success) back(parsed.error.issues[0].message);
    const row = parsed.data!;
    ({ error } = id
      ? await db.from(table).update(row).eq("id", id).eq("organization_id", orgId)
      : await db.from(table).insert({ ...row, organization_id: orgId }));
  }
  if (error) back(error.code === "23505" ? "That entry already exists." : "Could not save. Try again.");
  revalidatePath(path);
  back();
}
