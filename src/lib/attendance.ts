import type { AttendanceLog, Holiday, LeaveRequest } from "@/types/database";

export type DayKind = "present" | "half_day" | "absent" | "on_leave" | "in_progress" | "holiday" | "weekly_off" | "none";
export type Day = { date: string; kind: DayKind; log?: AttendanceLog; note?: string };
type Input = {
  month: string; today: string; joining: string; weeklyOff: number[];
  logs: AttendanceLog[]; holidays: Holiday[]; leaves: LeaveRequest[];
};

export const dayLabel: Record<DayKind, string> = {
  present: "Present", half_day: "Half day", absent: "Absent", on_leave: "On leave",
  in_progress: "No check-out", holiday: "Holiday", weekly_off: "Weekly off", none: "",
};
export const hours = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

export function buildMonth({ month, today, joining, weeklyOff, logs, holidays, leaves }: Input) {
  const days: Day[] = daysInMonth(month).map((date) => {
    const log = logs.find((l) => l.work_date === date);
    const holiday = holidays.find((h) => h.holiday_date === date);
    const leave = leaves.find((l) => l.status === "approved" && l.start_date <= date && l.end_date >= date);
    const off = weeklyOff.includes(new Date(`${date}T00:00:00Z`).getUTCDay());
    let kind: DayKind = "none";
    if (log) kind = log.status === "absent" && (leave || holiday || off) ? (leave ? "on_leave" : holiday ? "holiday" : "weekly_off") : log.status;
    else if (holiday) kind = "holiday";
    else if (off) kind = "weekly_off";
    else if (leave) kind = "on_leave";
    else if (date < today && date >= joining) kind = "absent";
    return { date, kind, log, note: holiday?.name };
  });
  const count = (kind: DayKind) => days.filter((d) => d.kind === kind).length;
  return {
    days,
    present: count("present"),
    halfDay: count("half_day"),
    absent: count("absent"),
    onLeave: count("on_leave"),
    late: logs.filter((l) => l.is_late).length,
    worked: logs.reduce((sum, l) => sum + l.working_minutes, 0),
    overtime: logs.reduce((sum, l) => sum + l.overtime_minutes, 0),
  };
}
