"use client";
import Link from "next/link";
import { useActionState } from "react";
import { roleLabel } from "@/lib/utils";
import type { Profile, UserRole } from "@/types/database";
import { saveEmployee } from "./actions";

type Option = { id: string; name: string };
type Props = {
  org: string; roles: UserRole[]; departments: Option[]; designations: Option[]; teams: Option[]; employee?: Profile;
};
const input = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2";

export function EmployeeForm({ org, roles, departments, designations, teams, employee }: Props) {
  const [state, action, busy] = useActionState(saveEmployee, {});
  const value = (name: keyof Profile | "password") =>
    state.values?.[name] ?? (name === "password" ? "" : String(employee?.[name] ?? ""));
  const field = (name: keyof Profile | "password", label: string, type = "text", required = false) => (
    <label className="text-sm">{label}
      <input className={input} name={name} type={type} required={required} defaultValue={value(name)} />
    </label>
  );
  const select = (name: keyof Profile, label: string, options: Option[], empty?: string) => (
    <label className="text-sm">{label}
      <select className={input} name={name} defaultValue={value(name) || (empty ? "" : "employee")}>
        {empty && <option value="">{empty}</option>}
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );

  return (
    <form key={JSON.stringify(state.values)} action={action} className="card grid max-w-3xl gap-4 sm:grid-cols-2">
      <input type="hidden" name="org" value={org} />
      {employee && <input type="hidden" name="id" value={employee.id} />}
      {field("full_name", "Full name", "text", true)}
      {!employee && field("email", "Email", "email", true)}
      {!employee && field("password", "Temporary password (optional)", "password")}
      {select("role", "Role", roles.map((r) => ({ id: r, name: roleLabel(r) })))}
      {field("employee_id", "Employee ID")}
      {field("phone", "Phone", "tel")}
      {field("joining_date", "Joining date", "date", true)}
      {select("department_id", "Department", departments, "None")}
      {select("designation_id", "Designation", designations, "None")}
      {select("team_id", "Team", teams, "None")}
      {state.error && <p role="alert" className="text-sm text-red-400 sm:col-span-2">{state.error}</p>}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={busy} className="rounded-lg bg-violet-600 px-5 py-2 disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
        <Link href={`/admin/employees?org=${org}`} className="text-sm text-slate-400">Cancel</Link>
      </div>
    </form>
  );
}
