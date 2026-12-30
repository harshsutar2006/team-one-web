import { CompanyPicker } from "@/components/admin/records";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { companyContext } from "@/lib/staff";
import { roleLabel } from "@/lib/utils";
import { saveBalance } from "./actions";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";
const types = ["casual", "sick", "earned", "unpaid"] as const;

export default async function BalancesPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requireUser();
  const { db, companies, orgId } = await companyContext(me, (await searchParams).org);
  const staff = ["super_admin", "admin", "hr"].includes(me.role);
  const year = new Date().getUTCFullYear() + (new Date().getUTCMonth() === 11 && new Date().getUTCDate() === 31 ? 1 : 0);
  const [org, people, balances, leaves, holidays] = await Promise.all([
    db.from("organizations").select("weekly_off").eq("id", orgId).single(),
    db.from("profiles").select("id, full_name").eq("organization_id", orgId).eq("is_active", true).order("full_name"),
    db.from("leave_balances").select("*").eq("organization_id", orgId).eq("year", year),
    db.from("leave_requests").select("*").eq("organization_id", orgId).eq("status", "approved")
      .gte("start_date", `${year}-01-01`).lte("start_date", `${year}-12-31`),
    db.from("holidays").select("holiday_date").eq("organization_id", orgId),
  ]);
  const closed = new Set(holidays.data?.map((h) => h.holiday_date));
  const off = org.data?.weekly_off ?? [0, 6];
  const used = (userId: string, type: string) => (leaves.data ?? []).filter((l) => l.user_id === userId && l.leave_type === type)
    .reduce((total, l) => {
      let days = 0;
      for (let d = new Date(`${l.start_date}T00:00:00Z`); d.toISOString().slice(0, 10) <= l.end_date; d.setUTCDate(d.getUTCDate() + 1)) {
        if (!off.includes(d.getUTCDay()) && !closed.has(d.toISOString().slice(0, 10))) days += l.is_half_day ? 0.5 : 1;
      }
      return total + days;
    }, 0);
  const shown = staff ? people.data ?? [] : (people.data ?? []).filter((p) => p.id === me.id);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Leave balances {year}</h1>
      <CompanyPicker companies={companies} org={orgId} />
      {staff && (
        <form action={saveBalance} className="card flex flex-wrap gap-2">
          <input type="hidden" name="org" value={orgId} />
          <input type="hidden" name="year" value={year} />
          <select name="user_id" required aria-label="Person" className={input}>
            {people.data?.filter((p) => p.id !== me.id).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
          <select name="leave_type" aria-label="Leave type" className={input}>
            {types.map((t) => <option key={t} value={t}>{roleLabel(t)}</option>)}
          </select>
          <input type="number" name="allocated_days" min={0} max={366} step={0.5} required placeholder="Days" className={input} />
          <button className="rounded-lg bg-violet-600 px-4 py-2 text-sm">Save</button>
        </form>
      )}
      <Card className="overflow-x-auto">
        <p className="mb-2 text-sm text-slate-400">Days used / days allowed</p>
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead className="text-slate-400"><tr><th className="p-2">Name</th>{types.map((t) => <th key={t} className="p-2">{roleLabel(t)}</th>)}</tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id} className="border-t border-slate-800">
                <td className="p-2">{p.full_name}</td>
                {types.map((t) => (
                  <td key={t} className="p-2">{used(p.id, t)} / {balances.data?.find((b) => b.user_id === p.id && b.leave_type === t)?.allocated_days ?? "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
