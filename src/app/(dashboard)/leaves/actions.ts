"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function done(error?: string): never {
  revalidatePath("/leaves");
  revalidatePath("/");
  redirect(`/leaves?${error ? `error=${encodeURIComponent(error)}` : "ok=1"}`);
}

const schema = z.object({
  leave_type: z.enum(["casual", "sick", "earned", "unpaid"]),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  reason: z.string().trim().min(3).max(500),
});

export async function applyLeave(form: FormData) {
  const me = await requireUser(["admin", "hr", "manager", "employee"]);
  const half = form.get("is_half_day") === "on";
  const parsed = schema.safeParse({ ...Object.fromEntries(form), ...(half && { end_date: form.get("start_date") }) });
  if (!parsed.success) done("Fill in the dates and a reason.");
  const row = parsed.data;
  if (row.end_date < row.start_date) done("The end date is before the start date.");

  const db = await createClient();
  const clash = await db.from("leave_requests").select("id").eq("user_id", me.id)
    .in("status", ["pending", "approved"]).lte("start_date", row.end_date).gte("end_date", row.start_date).limit(1);
  if (clash.data?.length) done("You already have leave on those dates.");
  const { error } = await db.from("leave_requests")
    .insert({ ...row, is_half_day: half, user_id: me.id, organization_id: me.organization_id! });
  done(error ? "Could not send the request." : undefined);
}

export async function cancelLeave(form: FormData) {
  await requireUser();
  const db = await createClient();
  const { error } = await db.rpc("cancel_leave", { request_id: String(form.get("id")) });
  done(error?.message);
}

export async function reviewLeave(form: FormData) {
  await requireUser(["super_admin", "admin", "hr", "manager"]);
  const db = await createClient();
  const { error } = await db.rpc("review_leave", {
    request_id: String(form.get("id")),
    approve: form.get("decision") === "approve",
    comment: String(form.get("comment") ?? "").trim().slice(0, 500),
  });
  done(error?.message);
}
