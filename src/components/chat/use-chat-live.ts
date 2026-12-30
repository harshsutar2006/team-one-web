"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Returns a counter that changes on new chat activity, and the set of people online. */
export function useChatLive(meId: string, orgId: string) {
  const [tick, setTick] = useState(0);
  const [online, setOnline] = useState<string[]>([]);

  useEffect(() => {
    const db = createClient();
    let stopped = false;
    const channels: ReturnType<typeof db.channel>[] = [];
    const bump = () => setTick((n) => n + 1);

    (async () => {
      await db.realtime.setAuth();
      if (stopped) return;
      const changes = db.channel(`chat-${crypto.randomUUID()}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, bump)
        .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, (p) => {
          if ((p.new as { user_id?: string }).user_id !== meId) bump();
        })
        .subscribe();
      const presence = db.channel(`org:${orgId}`, { config: { private: true, presence: { key: meId } } });
      presence
        .on("presence", { event: "sync" }, () => setOnline(Object.keys(presence.presenceState())))
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void presence.track({ at: Date.now() });
        });
      channels.push(changes, presence);
    })();

    return () => {
      stopped = true;
      channels.forEach((c) => void db.removeChannel(c));
    };
  }, [meId, orgId]);

  return { tick, online };
}
