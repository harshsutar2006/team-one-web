import Link from "next/link";
import { companyContext, manageable, orgLists, requireStaff } from "@/lib/staff";
import { roleLabel } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { setActive } from "./actions";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";
type Search = { org?: string; q?: string; role?: string; department?: string; status?: string };

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const me = await requireStaff();
  const params = await searchParams;
  const { db, companies, orgId } = await companyContext(me, params.org);
  const { departments } = await orgLists(db, orgId);

  let query = db.from("profiles").select("*").eq("organization_id", orgId).order("full_name").limit(200);
  const q = params.q?.replace(/[,()%*\\"]/g, "").trim();
  if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,employee_id.ilike.%${q}%`);
  if (params.role) query = query.eq("role", params.role as UserRole);
  if (params.department) query = query.eq("department_id", params.department);
  if (params.status) query = query.eq("is_active", params.status === "active");
  const { data: people, error } = await query;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Employees</h1>
        <Link href={`/admin/employees/import?org=${orgId}`} className="ml-auto text-sm text-violet-400">Import CSV</Link>
        <Link href={`/admin/activity?org=${orgId}`} className="text-sm text-violet-400">Activity log</Link>
        <Link href={`/admin/employees/new?org=${orgId}`} className="rounded-lg bg-violet-600 px-4 py-2 text-sm">Add person</Link>
      </div>
      <form className="flex flex-wrap gap-2">
        {companies.length > 0 && (
          <select name="org" defaultValue={orgId} className={input} aria-label="Company">
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <input name="q" defaultValue={params.q} placeholder="Name, email or ID" className={input} />
        <select name="role" defaultValue={params.role ?? ""} className={input} aria-label="Role">
          <option value="">All roles</option>
          {["admin", "hr", "manager", "employee"].map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
        </select>
        <select name="department" defaultValue={params.department ?? ""} className={input} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select name="status" defaultValue={params.status ?? ""} className={input} aria-label="Status">
          <option value="">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
        <button className="rounded-lg bg-slate-800 px-4 py-2 text-sm">Apply</button>
      </form>
      <div className="card overflow-x-auto">
        {error && <p className="text-red-400">Could not load people. Try again.</p>}
        {!error && !people?.length && <p className="text-slate-500">No one matches.</p>}
        {!!people?.length && (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-400"><tr>{["Name", "Email", "Role", "Status", ""].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className="border-t border-slate-800">
                  <td className="p-2">{p.full_name}</td>
                  <td className="p-2">{p.email}</td>
                  <td className="p-2">{roleLabel(p.role)}</td>
                  <td className={`p-2 ${p.is_active ? "text-emerald-400" : "text-red-400"}`}>{p.is_active ? "Active" : "Inactive"}</td>
                  <td className="p-2">
                    {p.id !== me.id && manageable(me.role).includes(p.role) && (
                      <div className="flex gap-3">
                        <Link href={`/admin/employees/${p.id}`} className="text-violet-400">Edit</Link>
                        <form action={setActive}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="active" value={String(!p.is_active)} />
                          <button className="text-slate-400">{p.is_active ? "Deactivate" : "Activate"}</button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
