import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toLocal } from "@/lib/time";
import { roleLabel } from "@/lib/utils";
import { requestCorrection, reviewCorrection } from "./actions";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";

export default async function CorrectionsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireUser();
  const { error, ok } = await searchParams;
  const db = await createClient();
  // Access rules already limit this to your own requests and those of people you oversee.
  const [requests, people] = await Promise.all([
    db.from("attendance_corrections").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("profiles").select("id, full_name, role"),
  ]);
  const person = (id: string) => people.data?.find((p) => p.id === id);
  const time = (iso: string) => toLocal(new Date(iso), "Asia/Kolkata").slice(11);
  const canReview = (id: string) => {
    const role = person(id)?.role;
    return id !== me.id && !!role && (me.role === "super_admin" || (me.role === "admin" && role !== "admin" && role !== "super_admin")
      || (me.role === "hr" && (role === "manager" || role === "employee")) || (me.role === "manager" && role === "employee"));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Attendance corrections</h1>
      {error && <p role="alert" className="text-red-400">{error}</p>}
      {ok && <p role="status" className="text-emerald-400">Saved.</p>}
      {me.role !== "super_admin" && (
        <Card title="Ask for a correction">
          <form action={requestCorrection} className="flex flex-wrap items-end gap-3 text-sm">
            <label>Date<br /><input type="date" name="work_date" required className={input} /></label>
            <label>Check-in<br /><input type="time" name="in" required className={input} /></label>
            <label>Check-out<br /><input type="time" name="out" required className={input} /></label>
            <input name="reason" placeholder="Reason" required minLength={3} maxLength={500} className={`${input} flex-1`} />
            <button className="rounded-lg bg-violet-600 px-4 py-2">Send</button>
          </form>
        </Card>
      )}
      <Card title="Requests">
        {!requests.data?.length && <p className="text-sm text-slate-500">No requests.</p>}
        {requests.data?.map((r) => (
          <div key={r.id} className="border-t border-slate-800 py-3 text-sm first:border-0">
            <p className="font-medium">{person(r.user_id)?.full_name} · {r.work_date} · {time(r.requested_check_in)}–{time(r.requested_check_out)}</p>
            <p className="text-slate-400">{r.reason} · {roleLabel(r.status)}{r.review_comment && ` · Reply: ${r.review_comment}`}</p>
            {r.status === "pending" && canReview(r.user_id) && (
              <form action={reviewCorrection} className="mt-2 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input name="comment" placeholder="Comment (optional)" maxLength={500} className={`${input} flex-1`} />
                <button name="decision" value="approve" className="rounded-lg bg-emerald-600 px-4 py-2">Approve</button>
                <button name="decision" value="reject" className="rounded-lg bg-red-600 px-4 py-2">Reject</button>
              </form>
            )}
          </div>
        ))}
      </Card>
    </div>
  );
}
