import { CompanyPicker } from "@/components/admin/records";
import { Card } from "@/components/ui/card";
import { daysInMonth } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { companyContext } from "@/lib/staff";
import { toLocal, zonedToIso } from "@/lib/time";
import { roleLabel } from "@/lib/utils";
import { changeEvent } from "./actions";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";
type Search = { org?: string; month?: string; error?: string };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Search> }) {
  const me = await requireUser();
  const params = await searchParams;
  const { db, companies, orgId } = await companyContext(me, params.org);
  const { data: org } = await db.from("organizations").select("timezone").eq("id", orgId).single();
  const zone = org?.timezone ?? "Asia/Kolkata";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : toLocal(new Date(), zone).slice(0, 7);
  const dates = daysInMonth(month);
  const last = dates[dates.length - 1];
  const staff = ["super_admin", "admin", "hr"].includes(me.role);

  const [events, holidays, people, teams, guests] = await Promise.all([
    db.from("calendar_events").select("*").eq("organization_id", orgId)
      .gte("starts_at", zonedToIso(`${dates[0]}T00:00`, zone)).lte("starts_at", zonedToIso(`${last}T23:59`, zone)).order("starts_at"),
    db.from("holidays").select("*").eq("organization_id", orgId).gte("holiday_date", dates[0]).lte("holiday_date", last),
    db.from("profiles").select("id, full_name").eq("organization_id", orgId).eq("is_active", true).order("full_name"),
    db.from("teams").select("id, name, manager_id").eq("organization_id", orgId).order("name"),
    db.from("event_attendees").select("*"),
  ]);
  const myTeams = (teams.data ?? []).filter((t) => staff || t.manager_id === me.id);
  const scopes = ["personal", ...(myTeams.length ? ["team"] : []), ...(staff ? ["company"] : [])];
  const nameOf = (id: string) => people.data?.find((p) => p.id === id)?.full_name ?? "Someone";
  const dayOf = (iso: string) => toLocal(new Date(iso), zone).slice(0, 10);
  const when = (iso: string) => toLocal(new Date(iso), zone).replace("T", " ");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Calendar</h1>
      <CompanyPicker companies={companies} org={orgId} />
      {params.error && <p role="alert" className="text-red-400">{params.error}</p>}

      <details className="card">
        <summary className="cursor-pointer font-semibold">New event or meeting</summary>
        <form action={changeEvent} className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="org" value={orgId} />
          <input name="title" placeholder="Title" required minLength={2} maxLength={120} className={`${input} flex-1`} />
          <input name="location" placeholder="Location or link" maxLength={200} className={input} />
          <select name="event_type" aria-label="Type" className={input}>
            {["meeting", "event", "reminder"].map((t) => <option key={t} value={t}>{roleLabel(t)}</option>)}
          </select>
          <select name="scope" aria-label="Calendar" className={input}>
            {scopes.map((s) => <option key={s} value={s}>{roleLabel(s)} calendar</option>)}
          </select>
          <select name="team_id" aria-label="Team" className={input}>
            <option value="">No team</option>
            {myTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <label className="text-sm">Start <input type="datetime-local" name="starts_at" required className={input} /></label>
          <label className="text-sm">End <input type="datetime-local" name="ends_at" required className={input} /></label>
          <select name="remind_minutes_before" aria-label="Reminder" className={input}>
            <option value="">No reminder</option>
            {[5, 15, 30, 60].map((m) => <option key={m} value={m}>Remind {m} min before</option>)}
          </select>
          <fieldset className="flex max-h-32 w-full flex-wrap gap-3 overflow-y-auto text-sm">
            <legend className="mb-1 text-slate-400">Invite</legend>
            {people.data?.filter((p) => p.id !== me.id).map((p) => (
              <label key={p.id}><input type="checkbox" name="guests" value={p.id} /> {p.full_name}</label>
            ))}
          </fieldset>
          <button name="intent" value="create" className="rounded-lg bg-violet-600 px-5 py-2 text-sm">Save</button>
        </form>
      </details>

      <form className="flex gap-2">
        <input type="hidden" name="org" value={orgId} />
        <input type="month" name="month" defaultValue={month} aria-label="Month" className={input} />
        <button className="rounded-lg bg-slate-800 px-4 py-2 text-sm">Show</button>
      </form>

      <Card>
        <div className="grid grid-cols-7 gap-1 text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="text-center text-slate-500">{d}</div>)}
          {Array.from({ length: new Date(`${dates[0]}T00:00:00Z`).getUTCDay() }, (_, i) => <div key={i} />)}
          {dates.map((date) => (
            <div key={date} className="min-h-20 overflow-hidden rounded-lg bg-slate-900 p-1">
              <div className="text-slate-400">{Number(date.slice(8))}</div>
              {holidays.data?.filter((h) => h.holiday_date === date).map((h) => <div key={h.id} className="truncate rounded bg-fuchsia-900/60 px-1">{h.name}</div>)}
              {events.data?.filter((e) => dayOf(e.starts_at) === date).map((e) => <div key={e.id} className="truncate rounded bg-violet-900/60 px-1">{e.title}</div>)}
            </div>
          ))}
        </div>
      </Card>

      <Card title="This month">
        {!events.data?.length && <p className="text-sm text-slate-500">No events this month.</p>}
        {events.data?.map((e) => {
          const invited = (guests.data ?? []).filter((g) => g.event_id === e.id);
          const mine = invited.find((g) => g.user_id === me.id);
          return (
            <form key={e.id} action={changeEvent} className="border-t border-slate-800 py-3 text-sm first:border-0">
              <input type="hidden" name="org" value={orgId} />
              <input type="hidden" name="id" value={e.id} />
              <p className="font-medium">{e.title} <span className="text-slate-500">· {roleLabel(e.scope)} {e.event_type}</span></p>
              <p className="text-slate-400">{when(e.starts_at)} to {when(e.ends_at)}{e.location && ` · ${e.location}`} · by {nameOf(e.created_by)}</p>
              {!!invited.length && <p className="text-slate-400">{invited.map((g) => `${nameOf(g.user_id)} (${g.response})`).join(", ")}</p>}
              <div className="mt-1 flex gap-4">
                {mine && <><button name="intent" value="accepted" className="text-emerald-400">Accept</button>
                  <button name="intent" value="declined" className="text-amber-400">Decline</button></>}
                {e.created_by === me.id && <button name="intent" value="delete" className="text-red-400">Delete</button>}
              </div>
            </form>
          );
        })}
      </Card>
    </div>
  );
}
