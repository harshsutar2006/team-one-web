import Link from "next/link";
import { CheckInCard } from "@/components/dashboard/check-in-card";
import { Card } from "@/components/ui/card";
import { buildMonth, dayLabel, daysInMonth, hours, type DayKind } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const colour: Record<DayKind, string> = {
  present: "bg-emerald-900/60", half_day: "bg-amber-900/60", absent: "bg-red-900/60", on_leave: "bg-sky-900/60",
  in_progress: "bg-violet-900/60", holiday: "bg-fuchsia-900/60", weekly_off: "bg-slate-800/60", none: "",
};

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await requireUser(["admin", "hr", "manager", "employee"]);
  const db = await createClient();
  const { data: org } = await db.from("organizations").select("*").eq("id", me.organization_id!).single();
  const timezone = org?.timezone ?? "Asia/Kolkata";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
  const asked = (await searchParams).month ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const dates = daysInMonth(month);
  const first = dates[0];
  const last = dates[dates.length - 1];

  const [logs, holidays, leaves, todayLog] = await Promise.all([
    db.from("attendance_logs").select("*").eq("user_id", me.id).gte("work_date", first).lte("work_date", last),
    db.from("holidays").select("*").eq("organization_id", me.organization_id!).gte("holiday_date", first).lte("holiday_date", last),
    db.from("leave_requests").select("*").eq("user_id", me.id).eq("status", "approved").lte("start_date", last).gte("end_date", first),
    db.from("attendance_logs").select("*").eq("user_id", me.id).eq("work_date", today).maybeSingle(),
  ]);
  const summary = buildMonth({
    month, today, joining: me.joining_date, weeklyOff: org?.weekly_off ?? [0, 6],
    logs: logs.data ?? [], holidays: holidays.data ?? [], leaves: leaves.data ?? [],
  });
  const time = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }) : "–";
  const stats = [
    ["Present", summary.present], ["Late", summary.late], ["Half day", summary.halfDay], ["Absent", summary.absent],
    ["On leave", summary.onLeave], ["Total hours", hours(summary.worked)], ["Overtime", hours(summary.overtime)],
  ];
  const offset = new Date(`${first}T00:00:00Z`).getUTCDay();
  const history = summary.days.filter((d) => d.log).reverse();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Attendance</h1>
      <Link href="/attendance/corrections" className="inline-block text-sm text-violet-400">Corrections →</Link>
      <CheckInCard checkIn={todayLog.data?.check_in_at ?? null} checkOut={todayLog.data?.check_out_at ?? null}
        minutes={todayLog.data?.working_minutes ?? 0} timezone={timezone} />
      <form className="flex gap-2">
        <input type="month" name="month" defaultValue={month} aria-label="Month"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm" />
        <button className="rounded-lg bg-slate-800 px-4 py-2 text-sm">Show</button>
      </form>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {stats.map(([label, value]) => (
          <Card key={label}><p className="text-xs text-slate-400">{label}</p><p className="text-xl font-semibold">{value}</p></Card>
        ))}
      </div>
      <Card title="Calendar">
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="text-slate-500">{d}</div>)}
          {Array.from({ length: offset }, (_, i) => <div key={i} />)}
          {summary.days.map((d) => (
            <div key={d.date} title={d.note ?? dayLabel[d.kind]} className={`min-h-14 rounded-lg p-1 ${colour[d.kind]}`}>
              <div className="font-medium">{Number(d.date.slice(8))}</div>
              <div className="hidden text-slate-300 sm:block">{dayLabel[d.kind]}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="History" className="overflow-x-auto">
        {!history.length && <p className="text-sm text-slate-500">No check-ins this month.</p>}
        {!!history.length && (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-400"><tr>{["Date", "In", "Out", "Worked", "Late by", "Status"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
            <tbody>
              {history.map((d) => (
                <tr key={d.date} className="border-t border-slate-800">
                  <td className="p-2">{d.date}</td><td className="p-2">{time(d.log!.check_in_at)}</td><td className="p-2">{time(d.log!.check_out_at)}</td>
                  <td className="p-2">{hours(d.log!.working_minutes)}</td><td className="p-2">{d.log!.late_minutes ? `${d.log!.late_minutes}m` : "–"}</td>
                  <td className="p-2">{d.date === today && d.kind === "in_progress" ? "Working" : dayLabel[d.kind]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
