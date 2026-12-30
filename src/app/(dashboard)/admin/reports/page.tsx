import Link from "next/link";
import { buildReport, type ReportParams } from "@/lib/reports";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  const params = await searchParams;
  const r = await buildReport(params);
  const download = new URLSearchParams({
    org: r.orgId, view: r.view, date: r.date, month: r.month, department: params.department ?? "", team: params.team ?? "",
  });
  const select = (name: string, value: string, options: { id: string; name: string }[], label: string, all?: string) => (
    <select name={name} defaultValue={value} aria-label={label} className={input}>
      {all && <option value="">{all}</option>}
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Attendance reports</h1>
      <Link href="/attendance/corrections" className="inline-block text-sm text-violet-400">Correction requests →</Link>
      <form className="flex flex-wrap gap-2">
        {r.companies.length > 0 && select("org", r.orgId, r.companies, "Company")}
        {select("view", r.view, [{ id: "daily", name: "Daily" }, { id: "monthly", name: "Monthly" }], "Report type")}
        <label className="text-sm">Day <input type="date" name="date" defaultValue={r.date} className={input} /></label>
        <label className="text-sm">Month <input type="month" name="month" defaultValue={r.month} className={input} /></label>
        {select("department", params.department ?? "", r.departments, "Department", "All departments")}
        {select("team", params.team ?? "", r.teams, "Team", "All teams")}
        <button className="rounded-lg bg-slate-800 px-4 py-2 text-sm">Show</button>
      </form>
      <a href={`/admin/reports/export?${download}`} className="inline-block rounded-lg bg-violet-600 px-4 py-2 text-sm">Download CSV</a>
      <div className="card overflow-x-auto">
        <p className="mb-2 text-sm text-slate-400">{r.view === "daily" ? r.date : r.month} · {r.rows.length} people</p>
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead className="text-slate-400"><tr>{r.headers.map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {r.rows.map((row, i) => (
              <tr key={i} className="border-t border-slate-800">{row.map((v, j) => <td key={j} className="p-2">{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
        {!r.rows.length && <p className="p-2 text-slate-500">No people match these filters.</p>}
      </div>
    </div>
  );
}
