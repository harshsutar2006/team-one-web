"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const schema = z.object({
  name: z.string().trim().min(2, "Enter the company name."),
  shift_start: time,
  shift_end: time,
  grace_minutes: z.coerce.number().int().min(0).max(240),
  half_day_hours: z.coerce.number().positive().max(24),
  full_day_hours: z.coerce.number().positive().max(24),
  weekly_off: z.array(z.coerce.number().int().min(0).max(6)),
  is_active: z.boolean(),
});

export async function saveCompany(form: FormData) {
  await requireUser(["super_admin"]);
  const back = (error?: string) => redirect(`/super-admin${error ? `?error=${encodeURIComponent(error)}` : ""}`);
  const parsed = schema.safeParse({
    ...Object.fromEntries(form), weekly_off: form.getAll("weekly_off"), is_active: form.get("is_active") === "on",
  });
  if (!parsed.success) back("Check the values you entered.");
  const row = parsed.data!;
  if (row.shift_end <= row.shift_start || row.full_day_hours <= row.half_day_hours)
    back("Shift end and full-day hours must be greater than shift start and half-day hours.");

  const db = await createClient();
  const id = String(form.get("id") ?? "");
  const slug = row.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || crypto.randomUUID();
  const { error } = id
    ? await db.from("organizations").update(row).eq("id", id)
    : await db.from("organizations").insert({ ...row, slug });
  if (error) back(error.code === "23505" ? "A company with that name already exists." : "Could not save.");
  revalidatePath("/super-admin");
  back();
}
