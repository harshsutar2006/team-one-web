import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Organization } from "@/types/database";
import { saveCompany } from "./actions";

const input = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2";
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function CompanyForm({ company }: { company?: Organization }) {
  const fields = [
    ["name", "Company name", "text", ""], ["shift_start", "Shift start", "time", "09:00"], ["shift_end", "Shift end", "time", "17:00"],
    ["grace_minutes", "Grace minutes", "number", "15"], ["half_day_hours", "Half-day hours", "number", "4"],
    ["full_day_hours", "Full-day hours", "number", "8"],
  ] as const;
  const off = company?.weekly_off ?? [0, 6];
  return (
    <form action={saveCompany} className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
      {company && <input type="hidden" name="id" value={company.id} />}
      {fields.map(([name, label, type, fallback]) => (
        <label key={name}>{label}
          <input className={input} name={name} type={type} step={name.endsWith("hours") ? "0.5" : undefined} required
            defaultValue={String(company?.[name] ?? fallback)} />
        </label>
      ))}
      <fieldset className="flex flex-wrap gap-3 sm:col-span-3">
        <legend className="mb-1">Weekly off</legend>
        {days.map((d, i) => <label key={d}><input type="checkbox" name="weekly_off" value={i} defaultChecked={off.includes(i)} /> {d}</label>)}
      </fieldset>
      <label><input type="checkbox" name="is_active" defaultChecked={company?.is_active ?? true} /> Company is active</label>
      <div className="sm:col-span-3"><button className="rounded-lg bg-violet-600 px-5 py-2">Save</button></div>
    </form>
  );
}

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser(["super_admin"]);
  const { error } = await searchParams;
  const db = await createClient();
  const { data: companies } = await db.from("organizations").select("*").order("name");
  const counts = await Promise.all((companies ?? []).map((c) =>
    db.from("profiles").select("*", { count: "exact", head: true }).eq("organization_id", c.id).eq("is_active", true)));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Companies</h1>
      {error && <p role="alert" className="text-red-400">{error}</p>}
      <details className="card"><summary className="cursor-pointer font-semibold">Add a company</summary><CompanyForm /></details>
      {companies?.map((c, i) => (
        <section key={c.id} className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">{c.name}</h2>
              <p className="text-sm text-slate-400">{counts[i].count ?? 0} active people · {c.is_active ? "Active" : "Inactive"}</p>
            </div>
            <div className="flex gap-3 text-sm text-violet-400">
              <Link href={`/admin/employees/new?org=${c.id}`}>Add admin or staff</Link>
              <Link href={`/admin/employees?org=${c.id}`}>View people</Link>
            </div>
          </div>
          <details><summary className="mt-3 cursor-pointer text-sm text-slate-400">Edit and shift settings</summary><CompanyForm company={c} /></details>
        </section>
      ))}
    </div>
  );
}
