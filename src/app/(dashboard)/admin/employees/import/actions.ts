"use server";
import { z } from "zod";
import { parseCsv } from "@/lib/csv";
import { companyContext, manageable, orgLists, requireStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

export type ImportState = { results?: string[] };

export async function importEmployees(_: ImportState, form: FormData): Promise<ImportState> {
  const me = await requireStaff();
  const { db, orgId } = await companyContext(me, String(form.get("org")));
  const file = form.get("file");
  if (!orgId || !(file instanceof File) || !file.size || file.size > 200_000) return { results: ["Choose a CSV file under 200 KB."] };

  const [header, ...rows] = parseCsv(await file.text());
  const names = header?.map((h) => h.trim().toLowerCase()) ?? [];
  if (!["full_name", "email", "role", "joining_date"].every((n) => names.includes(n)))
    return { results: ["The first line must include full_name, email, role and joining_date."] };
  if (rows.length > 100) return { results: ["Import up to 100 people at a time."] };

  const lists = await orgLists(db, orgId);
  const find = (list: { id: string; name: string }[], name: string) => list.find((x) => x.name.toLowerCase() === name.toLowerCase())?.id;
  const schema = z.object({
    full_name: z.string().min(2), email: z.email(), role: z.enum(["admin", "hr", "manager", "employee"]), joining_date: z.iso.date(),
  });
  const admin = createAdminClient();
  const results: string[] = [];

  for (const [i, cells] of rows.entries()) {
    const v = Object.fromEntries(names.map((n, j) => [n, (cells[j] ?? "").trim()]));
    const line = `Line ${i + 2} (${v.email || "no email"}):`;
    const parsed = schema.safeParse({ ...v, email: v.email?.toLowerCase(), role: v.role?.toLowerCase() });
    if (!parsed.success) { results.push(`${line} check the name, email, role and date (YYYY-MM-DD).`); continue; }
    if (!manageable(me.role).includes(parsed.data.role)) { results.push(`${line} you cannot assign that role.`); continue; }
    const department_id = v.department ? find(lists.departments, v.department) : null;
    const team_id = v.team ? find(lists.teams, v.team) : null;
    if (department_id === undefined || team_id === undefined) { results.push(`${line} unknown department or team.`); continue; }

    const user = await admin.auth.admin.createUser({ email: parsed.data.email, email_confirm: true });
    if (user.error) { results.push(`${line} ${user.error.message}`); continue; }
    const id = user.data.user.id;
    const { error } = await admin.from("profiles").insert({
      ...parsed.data, id, organization_id: orgId, department_id, team_id, phone: v.phone || null, employee_id: v.employee_id || null,
    });
    if (error) {
      await admin.auth.admin.deleteUser(id);
      results.push(`${line} not added (the employee ID may already be used).`);
      continue;
    }
    await admin.from("activity_logs").insert({ organization_id: orgId, actor_id: me.id, action: "import", entity: "employee", entity_id: id });
    results.push(`${line} added.`);
  }
  return { results: results.length ? results : ["The file has no people in it."] };
}
