import "server-only";
import { buildMonth, dayLabel, daysInMonth, hours } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import type { AttendanceLog } from "@/types/database";
import { companyContext, orgLists } from "@/lib/staff";

export type ReportParams = { org?: string; view?: string; date?: string; month?: string; department?: string; team?: string };

export async function buildReport(params: ReportParams) {
  const me = await requireUser(["super_admin", "admin", "hr", "manager"]);
  const { db, companies, orgId } = await companyContext(me, params.org);
  const { data: org } = await db.from("organizations").select("*").eq("id", orgId).single();
  const timezone = org?.timezone ?? "Asia/Kolkata";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
  const view = params.view === "monthly" ? "monthly" : "daily";
  const date = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(params.date ?? "") ? params.date! : today;
  const month = view === "daily" ? date.slice(0, 7)
    : /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : today.slice(0, 7);
  const dates = daysInMonth(month);
  const [first, last] = [dates[0], dates[dates.length - 1]];

  const lists = await orgLists(db, orgId);
  let teams = lists.teams;
  if (me.role === "manager") {
    const own = await db.from("teams").select("id, name").eq("manager_id", me.id).order("name");
    teams = own.data ?? [];
  }

  let query = db.from("profiles").select("*").eq("organization_id", orgId).eq("is_active", true).order("full_name");
  if (me.role === "manager") query = query.in("team_id", teams.map((t) => t.id));
  if (params.department) query = query.eq("department_id", params.department);
  if (params.team) query = query.eq("team_id", params.team);
  const people = (await query).data ?? [];

  // Supabase returns at most 1000 rows per request, so logs are read in pages.
  const logs: AttendanceLog[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await db.from("attendance_logs").select("*").eq("organization_id", orgId)
      .gte("work_date", first).lte("work_date", last).order("id").range(from, from + 999);
    if (page.error) throw new Error(page.error.message);
    logs.push(...page.data);
    if (page.data.length < 1000) break;
  }
  const [holidays, leaves] = await Promise.all([
    db.from("holidays").select("*").eq("organization_id", orgId).gte("holiday_date", first).lte("holiday_date", last),
    db.from("leave_requests").select("*").eq("organization_id", orgId).eq("status", "approved").lte("start_date", last).gte("end_date", first),
  ]);

  const time = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }) : "";
  const headers = view === "daily"
    ? ["Name", "Employee ID", "Status", "In", "Out", "Worked", "Late (min)", "Overtime"]
    : ["Name", "Employee ID", "Present", "Late", "Half day", "Absent", "On leave", "Total hours", "Overtime"];

  const rows = people.map((p): (string | number)[] => {
    const s = buildMonth({
      month, today, joining: p.joining_date, weeklyOff: org?.weekly_off ?? [0, 6], holidays: holidays.data ?? [],
      logs: logs.filter((l) => l.user_id === p.id), leaves: (leaves.data ?? []).filter((l) => l.user_id === p.id),
    });
    const who = [p.full_name, p.employee_id ?? ""];
    if (view === "monthly") return [...who, s.present, s.late, s.halfDay, s.absent, s.onLeave, hours(s.worked), hours(s.overtime)];
    const d = s.days.find((x) => x.date === date)!;
    const status = d.kind === "none" ? (date === today ? "Not checked in" : "")
      : d.kind === "in_progress" && date === today ? "Working" : dayLabel[d.kind];
    return [...who, status, time(d.log?.check_in_at), time(d.log?.check_out_at),
      hours(d.log?.working_minutes ?? 0), d.log?.late_minutes ?? 0, hours(d.log?.overtime_minutes ?? 0)];
  });

  return { view, date, month, orgId, companies, departments: lists.departments, teams, headers, rows };
}
