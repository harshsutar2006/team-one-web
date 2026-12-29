"use client";
import { useEffect, useState, useTransition } from "react";
import { toggleAttendance } from "@/app/(dashboard)/actions";
import { Card } from "@/components/ui/card";

type Props = { checkIn: string | null; checkOut: string | null; minutes: number; timezone: string };
const two = (n: number) => String(n).padStart(2, "0");

export function CheckInCard({ checkIn, checkOut, minutes, timezone }: Props) {
  const [now, setNow] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const running = !!checkIn && !checkOut;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  const seconds = running && now ? Math.max(0, Math.floor((now - Date.parse(checkIn)) / 1000)) : 0;
  const elapsed = `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;

  return (
    <Card title="Today's attendance">
      <p className="text-3xl font-semibold tabular-nums">
        {running ? elapsed : checkOut ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : "Not checked in"}
      </p>
      {checkIn && (
        <p className="mt-1 text-sm text-slate-400" suppressHydrationWarning>
          In {time(checkIn)}{checkOut && ` · Out ${time(checkOut)}`}
        </p>
      )}
      {!checkOut && (
        <button disabled={busy}
          onClick={() => start(async () => setError((await toggleAttendance(running ? "out" : "in")).error ?? ""))}
          className="mt-4 rounded-lg bg-linear-to-r from-violet-600 to-indigo-500 px-5 py-2 font-medium disabled:opacity-50">
          {busy ? "Saving…" : running ? "Check out" : "Check in"}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </Card>
  );
}
