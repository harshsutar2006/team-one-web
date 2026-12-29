import Link from "next/link";
import { CheckInCard } from "@/components/dashboard/check-in-card";
import { Card, EmptyState } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const user = await requireUser();
  const db = await createClient();

  const { data: org } = user.organization_id
    ? await db.from("organizations").select("timezone").eq("id", user.organization_id).single()
    : { data: null };
  const timezone = org?.timezone ?? "Asia/Kolkata";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
  const month = `${today.slice(0, 7)}-01`;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const [mine, announcements, holidays] = await Promise.all([
    db.from("attendance_logs").select("*").eq("user_id", user.id).gte("work_date", month),
    db.from("announcements").select("*").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(5),
    db.from("holidays").select("*").gte("holiday_date", today).order("holiday_date").limit(5),
  ]);
  const logs = mine.data ?? [];
  const log = logs.find((l) => l.work_date === today);

  let stats: [string, string | number][];
  if (user.role === "employee") {
    const { count } = await db.from("leave_requests").select("*", { count: "exact", head: true })
      .eq("user_id", user.id).eq("status", "pending");
    stats = [
      ["Days checked in this month", logs.length],
      ["Late days", logs.filter((l) => l.is_late).length],
      ["Hours this month", (logs.reduce((sum, l) => sum + l.working_minutes, 0) / 60).toFixed(1)],
      ["Pending leave requests", count ?? 0],
    ];
  } else {
    let people = db.from("profiles").select("id").eq("is_active", true).neq("role", "super_admin");
    if (user.role === "manager") {
      const { data: teams } = await db.from("teams").select("id").eq("manager_id", user.id);
      people = people.in("team_id", (teams ?? []).map((t) => t.id));
    }
    const ids = ((await people).data ?? []).map((p) => p.id);
    const [present, pending] = await Promise.all([
      db.from("attendance_logs").select("is_late").eq("work_date", today).in("user_id", ids),
      db.from("leave_requests").select("*", { count: "exact", head: true }).eq("status", "pending").in("user_id", ids).neq("user_id", user.id),
    ]);
    stats = [
      [user.role === "manager" ? "Team members" : "Active people", ids.length],
      ["Checked in today", present.data?.length ?? 0],
      ["Late today", present.data?.filter((l) => l.is_late).length ?? 0],
      ["Leave requests waiting", pending.count ?? 0],
    ];
  }

  const actions = [["Apply for leave", "/leaves"], ["Calendar", "/calendar"], ["Chat", "/chat"]];
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{greeting}, {user.full_name}</h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([label, value]) => (
          <Card key={label}><p className="text-sm text-slate-400">{label}</p><p className="mt-1 text-3xl font-semibold">{value}</p></Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {user.organization_id && (
          <CheckInCard checkIn={log?.check_in_at ?? null} checkOut={log?.check_out_at ?? null}
            minutes={log?.working_minutes ?? 0} timezone={timezone} />
        )}
        <Card title="Quick actions">
          <div className="flex flex-wrap gap-2">
            {actions.map(([label, href]) => (
              <Link key={href} href={href} className="rounded-lg bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700">{label}</Link>
            ))}
          </div>
        </Card>
        <Card title="Announcements">
          {!announcements.data?.length && <EmptyState text="No announcements yet." />}
          {announcements.data?.map((a) => (
            <div key={a.id} className="border-t border-slate-800 py-2 first:border-0">
              <p className="font-medium">{a.is_pinned && "📌 "}{a.title}</p>
              <p className="text-sm text-slate-400">{a.body}</p>
            </div>
          ))}
        </Card>
        <Card title="Upcoming holidays">
          {!holidays.data?.length && <EmptyState text="No upcoming holidays." />}
          {holidays.data?.map((h) => (
            <div key={h.id} className="flex justify-between gap-3 py-1 text-sm">
              <span>{h.name}</span><span className="text-slate-400">{day(h.holiday_date)}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
