"use client";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CalendarEvent, Notification } from "@/types/database";

export function Alerts({ userId }: { userId: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState(false);
  const [due, setDue] = useState<CalendarEvent[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const db = createClient();
    db.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20)
      .then(({ data }) => setItems(data ?? []));
  }, [userId, reload]);

  useEffect(() => {
    const db = createClient();
    let stopped = false;
    let channel: ReturnType<typeof db.channel> | undefined;
    (async () => {
      await db.realtime.setAuth();
      if (stopped) return;
      channel = db.channel(`alerts-${crypto.randomUUID()}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          () => setReload((n) => n + 1))
        .subscribe((status) => setLive(status === "SUBSCRIBED"));
    })();

    const check = async () => {
      const now = Date.now();
      const { data } = await db.from("calendar_events").select("*").not("remind_minutes_before", "is", null)
        .gt("starts_at", new Date(now).toISOString()).order("starts_at").limit(50);
      setDue((data ?? []).filter((e) => Date.parse(e.starts_at) - e.remind_minutes_before! * 60000 <= now));
    };
    void check();
    const timer = setInterval(check, 30000);

    return () => {
      stopped = true;
      clearInterval(timer);
      if (channel) void db.removeChannel(channel);
    };
  }, [userId]);

  const unread = items.filter((n) => !n.read_at).length;
  async function markRead(id?: string) {
    let query = createClient().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
    if (id) query = query.eq("id", id);
    await query;
    setReload((n) => n + 1);
  }

  return (
    <div className="relative flex items-center gap-3">
      <span title={live ? "Live updates on" : "Connecting"} className={`size-2 rounded-full ${live ? "bg-emerald-400" : "bg-slate-600"}`} />
      <button aria-label={`Notifications, ${unread} unread`} onClick={() => setOpen(!open)} className="relative rounded-lg bg-slate-800 p-2">
        <Bell size={18} />
        {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-violet-600 px-1 text-[10px]">{unread}</span>}
      </button>
      {open && (
        <div className="card fixed inset-x-4 top-16 z-40 max-h-96 overflow-y-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80">
          {!items.length && <p className="text-sm text-slate-500">No notifications.</p>}
          {unread > 0 && <button onClick={() => markRead()} className="mb-2 text-sm text-violet-400">Mark all read</button>}
          {items.map((n) => (
            <button key={n.id} onClick={() => { void markRead(n.id); setOpen(false); if (n.link) router.push(n.link); }}
              className={`block w-full border-t border-slate-800 py-2 text-left text-sm ${n.read_at ? "text-slate-500" : ""}`}>
              <span className="font-medium">{n.title}</span>
              {n.body && <span className="block truncate text-slate-400">{n.body}</span>}
            </button>
          ))}
        </div>
      )}
      <div className="fixed bottom-4 right-4 z-50 space-y-2">
        {due.filter((e) => !dismissed.includes(e.id)).map((e) => (
          <div key={e.id} role="alert" className="card w-72 text-sm shadow-xl">
            <p className="font-medium">Reminder: {e.title}</p>
            <p className="text-slate-400">Starts at {new Date(e.starts_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p>
            <button onClick={() => setDismissed([...dismissed, e.id])} className="mt-2 text-violet-400">Dismiss</button>
          </div>
        ))}
      </div>
    </div>
  );
}
