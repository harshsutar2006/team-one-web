import Link from "next/link";
import { CompanyPicker } from "@/components/admin/records";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { companyContext } from "@/lib/staff";
import { roleLabel } from "@/lib/utils";
import type { LeaveRequest, UserRole } from "@/types/database";
import { applyLeave, cancelLeave, reviewLeave } from "./actions";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";
const approves: Record<UserRole, UserRole[]> = {
  super_admin: ["admin", "hr", "manager", "employee"], admin: ["hr", "manager", "employee"],
  hr: ["manager", "employee"], manager: ["employee"], employee: [],
};
const range = (r: LeaveRequest) =>
  `${roleLabel(r.leave_type)} · ${r.start_date}${r.is_half_day ? " (half day)" : r.end_date !== r.start_date ? ` to ${r.end_date}` : ""}`;

export default async function LeavesPage({ searchParams }: { searchParams: Promise<{ org?: string; error?: string; ok?: string }> }) {
  const me = await requireUser();
  const params = await searchParams;
  const { db, companies, orgId } = await companyContext(me, params.org);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  const [mine, pending, people, teams] = await Promise.all([
    db.from("leave_requests").select("*").eq("user_id", me.id).order("created_at", { ascending: false }).limit(100),
    db.from("leave_requests").select("*").eq("organization_id", orgId).eq("status", "pending").neq("user_id", me.id).order("start_date"),
    db.from("profiles").select("id, full_name, role, team_id").eq("organization_id", orgId),
    db.from("teams").select("id").eq("manager_id", me.id),
  ]);
  const myTeams = (teams.data ?? []).map((t) => t.id);
  const queue = (pending.data ?? []).flatMap((r) => {
    const p = people.data?.find((x) => x.id === r.user_id);
    const allowed = p && approves[me.role].includes(p.role) && (me.role !== "manager" || myTeams.includes(p.team_id ?? ""));
    return allowed ? [{ ...r, name: p.full_name }] : [];
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Leaves</h1>
      <Link href="/leaves/balances" className="inline-block text-sm text-violet-400">Leave balances →</Link>
      <CompanyPicker companies={companies} org={orgId} />
      {params.error && <p role="alert" className="text-red-400">{params.error}</p>}
      {params.ok && <p role="status" className="text-emerald-400">Saved.</p>}

      {me.role !== "super_admin" && (
        <Card title="Apply for leave">
          <form action={applyLeave} className="flex flex-wrap items-end gap-3 text-sm">
            <label>Type<br />
              <select name="leave_type" className={input}>
                {["casual", "sick", "earned", "unpaid"].map((t) => <option key={t} value={t}>{roleLabel(t)}</option>)}
              </select>
            </label>
            <label>From<br /><input type="date" name="start_date" required className={input} /></label>
            <label>To<br /><input type="date" name="end_date" required className={input} /></label>
            <label className="py-2"><input type="checkbox" name="is_half_day" /> Half day (From date)</label>
            <input name="reason" placeholder="Reason" required minLength={3} maxLength={500} className={`${input} w-full`} />
            <button className="rounded-lg bg-violet-600 px-5 py-2">Send request</button>
          </form>
        </Card>
      )}

      {me.role !== "employee" && (
        <Card title={`Waiting for approval (${queue.length})`}>
          {!queue.length && <p className="text-sm text-slate-500">Nothing to approve.</p>}
          {queue.map((r) => (
            <form key={r.id} action={reviewLeave} className="space-y-2 border-t border-slate-800 py-3 first:border-0">
              <p className="font-medium">{r.name}</p>
              <p className="text-sm text-slate-400">{range(r)} — {r.reason}</p>
              <input type="hidden" name="id" value={r.id} />
              <div className="flex flex-wrap gap-2">
                <input name="comment" placeholder="Comment (optional)" maxLength={500} className={`${input} flex-1`} />
                <button name="decision" value="approve" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm">Approve</button>
                <button name="decision" value="reject" className="rounded-lg bg-red-600 px-4 py-2 text-sm">Reject</button>
              </div>
            </form>
          ))}
        </Card>
      )}

      {me.role !== "super_admin" && (
        <Card title="My requests">
          {!mine.data?.length && <p className="text-sm text-slate-500">No leave requests yet.</p>}
          {mine.data?.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 py-3 first:border-0">
              <div className="text-sm">
                <p>{range(r)} — <span className="font-medium">{roleLabel(r.status)}</span></p>
                <p className="text-slate-400">{r.reason}{r.review_comment && ` · Reply: ${r.review_comment}`}</p>
              </div>
              {(r.status === "pending" || (r.status === "approved" && r.start_date > today)) && (
                <form action={cancelLeave}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="text-sm text-red-400">Cancel</button>
                </form>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
