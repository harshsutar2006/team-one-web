"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { zonedToIso } from "@/lib/time";

function done(error?: string): never {
  revalidatePath("/attendance");
  redirect(`/attendance/corrections?${error ? `error=${encodeURIComponent(error)}` : "ok=1"}`);
}

export async function requestCorrection(form: FormData) {
  const me = await requireUser(["admin", "hr", "manager", "employee"]);
  const parsed = z.object({
    work_date: z.iso.date(), in: z.string().regex(/^\d{2}:\d{2}$/), out: z.string().regex(/^\d{2}:\d{2}$/),
    reason: z.string().trim().min(3).max(500),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) done("Fill in every field.");
  const v = parsed.data;
  if (v.out <= v.in) done("Check-out must be after check-in.");

  const db = await createClient();
  const { data: org } = await db.from("organizations").select("timezone").eq("id", me.organization_id!).single();
  const zone = org?.timezone ?? "Asia/Kolkata";
  const requested_check_out = zonedToIso(`${v.work_date}T${v.out}`, zone);
  if (Date.parse(requested_check_out) > Date.now()) done("You cannot correct a time in the future.");
  const { error } = await db.from("attendance_corrections").insert({
    organization_id: me.organization_id!, user_id: me.id, work_date: v.work_date, reason: v.reason,
    requested_check_in: zonedToIso(`${v.work_date}T${v.in}`, zone), requested_check_out,
  });
  done(error ? "Could not send the request." : undefined);
}

export async function reviewCorrection(form: FormData) {
  await requireUser(["super_admin", "admin", "hr", "manager"]);
  const db = await createClient();
  const { error } = await db.rpc("review_correction", {
    request_id: String(form.get("id")), approve: form.get("decision") === "approve",
    comment: String(form.get("comment") ?? "").trim().slice(0, 500),
  });
  done(error?.message);
}
