"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Conversation, ConversationMember, Message } from "@/types/database";
import { Attachment } from "./attachment";
import { useChatLive } from "./use-chat-live";

type Person = { id: string; full_name: string; is_active: boolean };
type List = { conversations: Conversation[]; members: ConversationMember[]; people: Person[]; unread: Record<string, number> };
const input = "min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";

export function Chat({ meId, orgId }: { meId: string; orgId: string }) {
  const [db] = useState(() => createClient());
  const { tick, online } = useChatLive(meId, orgId);
  const [list, setList] = useState<List>({ conversations: [], members: [], people: [], unread: {} });
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(0);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [c, m, p] = await Promise.all([
        db.from("conversations").select("*").order("last_message_at", { ascending: false, nullsFirst: false }),
        db.from("conversation_members").select("*"),
        db.from("profiles").select("id, full_name, is_active").eq("organization_id", orgId).order("full_name"),
      ]);
      const unread: Record<string, number> = {};
      await Promise.all((c.data ?? []).map(async (conv) => {
        const since = m.data?.find((x) => x.conversation_id === conv.id && x.user_id === meId)?.last_read_at;
        let q = db.from("messages").select("*", { count: "exact", head: true }).eq("conversation_id", conv.id).neq("sender_id", meId);
        if (since) q = q.gt("created_at", since);
        unread[conv.id] = (await q).count ?? 0;
      }));
      if (!live) return;
      if (c.error) setError("Could not load chats.");
      setList({ conversations: c.data ?? [], members: m.data ?? [], people: p.data ?? [], unread });
    })();
    return () => { live = false; };
  }, [db, meId, orgId, tick, sent, active]);

  useEffect(() => {
    if (!active) return;
    let live = true;
    (async () => {
      const { data } = await db.from("messages").select("*").eq("conversation_id", active)
        .order("created_at", { ascending: false }).limit(100);
      if (!live) return;
      setMessages((data ?? []).reverse());
      await db.rpc("mark_conversation_read", { conversation: active });
    })();
    return () => { live = false; };
  }, [db, active, tick, sent]);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages]);

  const person = (id: string | null) => list.people.find((p) => p.id === id);
  const others = (conv: string) => list.members.filter((m) => m.conversation_id === conv && m.user_id !== meId);
  const title = (c: Conversation) => (c.is_group ? c.title : person(others(c.id)[0]?.user_id)?.full_name) ?? "Chat";
  const current = list.conversations.find((c) => c.id === active);
  const shown = messages.filter((m) => m.conversation_id === active);

  async function startChat(userId: string) {
    if (!userId) return;
    const { data, error } = await db.rpc("start_direct_chat", { other_user: userId });
    if (error) return setError("Could not start the chat.");
    setActive(data);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = String(data.get("body")).trim();
    const file = data.get("file") as File;
    if (!body && !file.size) return;
    if (file.size > 10 * 1024 * 1024) return setError("Files can be up to 10 MB.");
    setBusy(true);
    setError("");
    let attachment = {};
    if (file.size) {
      const path = `${active}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const upload = await db.storage.from("chat-attachments").upload(path, file);
      if (upload.error) { setBusy(false); return setError("Upload failed."); }
      attachment = { attachment_path: path, attachment_name: file.name, attachment_type: file.type, attachment_size: file.size };
    }
    const result = await db.from("messages").insert({ conversation_id: active, sender_id: meId, body: body || null, ...attachment });
    setBusy(false);
    if (result.error) return setError("Message not sent.");
    form.reset();
    setSent((n) => n + 1);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
      <aside className={`card space-y-2 ${active ? "hidden lg:block" : ""}`}>
        <select value="" onChange={(e) => startChat(e.target.value)} className={`${input} w-full`} aria-label="New chat">
          <option value="">New chat with…</option>
          {list.people.filter((p) => p.id !== meId && p.is_active).map((p) => (
            <option key={p.id} value={p.id}>{p.full_name}{online.includes(p.id) ? " (online)" : ""}</option>
          ))}
        </select>
        {!list.conversations.length && <p className="text-sm text-slate-500">No chats yet.</p>}
        {list.conversations.map((c) => (
          <button key={c.id} onClick={() => setActive(c.id)}
            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-800 ${c.id === active ? "bg-slate-800" : ""}`}>
            {!c.is_group && <span className={`size-2 rounded-full ${online.includes(others(c.id)[0]?.user_id) ? "bg-emerald-400" : "bg-slate-600"}`} />}
            <span className="flex-1 truncate">{c.is_group && "# "}{title(c)}</span>
            {c.id !== active && list.unread[c.id] > 0 && <span className="rounded-full bg-violet-600 px-2 text-xs">{list.unread[c.id]}</span>}
          </button>
        ))}
      </aside>

      <section className={`card flex h-[75vh] flex-col ${active ? "" : "hidden lg:flex"}`}>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        {!current && <p className="m-auto text-slate-500">Choose a chat.</p>}
        {current && (
          <>
            <div className="flex gap-3 border-b border-slate-800 pb-3">
              <button onClick={() => setActive("")} className="text-violet-400 lg:hidden">Back</button>
              <h2 className="font-semibold">{title(current)}</h2>
              {!current.is_group && <span className="text-sm text-slate-400">{online.includes(others(active)[0]?.user_id) ? "Online" : "Offline"}</span>}
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto py-3">
              {shown.map((m) => {
                const mine = m.sender_id === meId;
                const read = others(active).length > 0 && others(active).every((o) => o.last_read_at && Date.parse(o.last_read_at) >= Date.parse(m.created_at));
                return (
                  <div key={m.id} className={`w-fit max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? "ml-auto bg-violet-600" : "bg-slate-800"}`}>
                    {current.is_group && !mine && <p className="text-xs text-violet-300">{person(m.sender_id)?.full_name}</p>}
                    {m.attachment_path && <Attachment message={m} />}
                    {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                    <p className="text-right text-[10px] opacity-70">
                      {new Date(m.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      {mine && <span title={read ? "Read" : "Sent"}> {read ? "✓✓" : "✓"}</span>}
                    </p>
                  </div>
                );
              })}
              <div ref={end} />
            </div>
            <form key={active} onSubmit={send} className="flex flex-wrap gap-2">
              <input name="body" placeholder="Message" maxLength={4000} autoComplete="off" className={`${input} flex-1`} />
              <input name="file" type="file" aria-label="Attach a file" className="w-44 text-xs" />
              <button disabled={busy} className="rounded-lg bg-violet-600 px-4 py-2 text-sm disabled:opacity-50">{busy ? "Sending…" : "Send"}</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
