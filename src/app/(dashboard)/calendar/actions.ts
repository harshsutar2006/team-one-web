"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { companyContext } from "@/lib/staff";
import { zonedToIso } from "@/lib/time";

const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const schema = z.object({
  title: z.string().trim().min(2).max(120),
  location: z.string().trim().max(200),
  event_type: z.enum(["event", "meeting", "reminder"]),
  scope: z.enum(["company", "team", "personal"]),
  team_id: z.union([z.literal(""), z.guid()]),
  starts_at: local,
  ends_at: local,
  remind_minutes_before: z.union([z.literal(""), z.coerce.number().int().min(0)]),
});

export async function changeEvent(form: FormData) {
  const me = await requireUser();
  const { db, orgId } = await companyContext(me, String(form.get("org")));
  const intent = String(form.get("intent"));
  const id = String(form.get("id") ?? "");
  const back = (error?: string) => redirect(`/calendar?org=${orgId}${error ? `&error=${encodeURIComponent(error)}` : ""}`);
  let failed = false;

  if (intent === "create") {
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) back("Fill in the title, start and end.");
    const row = parsed.data!;
    if (row.ends_at < row.starts_at) back("The end is before the start.");
    if (row.scope === "team" && !row.team_id) back("Choose a team.");
    const { data: org } = await db.from("organizations").select("timezone").eq("id", orgId).single();
    const zone = org?.timezone ?? "Asia/Kolkata";
    const { data, error } = await db.from("calendar_events").insert({
      ...row, organization_id: orgId, created_by: me.id,
      team_id: row.scope === "team" ? row.team_id : null,
      remind_minutes_before: row.remind_minutes_before === "" ? null : row.remind_minutes_before,
      starts_at: zonedToIso(row.starts_at, zone), ends_at: zonedToIso(row.ends_at, zone),
    }).select("id").single();
    failed = !!error;
    const guests = form.getAll("guests").map(String).filter((g) => g !== me.id);
    if (data && guests.length) {
      failed = !!(await db.from("event_attendees").insert(guests.map((user_id) => ({ event_id: data.id, user_id })))).error;
    }
  } else if (intent === "delete") {
    failed = !!(await db.from("calendar_events").delete().eq("id", id)).error;
  } else if (intent === "accepted" || intent === "declined") {
    failed = !!(await db.from("event_attendees").update({ response: intent }).eq("event_id", id).eq("user_id", me.id)).error;
  }
  if (failed) back("You are not allowed to do that, or it could not be saved.");
  revalidatePath("/calendar");
  back();
}
