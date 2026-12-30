"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const back = (kind: "ok" | "error", text: string) => redirect(`/profile?${kind}=${encodeURIComponent(text)}`);

export async function saveDetails(form: FormData) {
  const me = await requireUser();
  const full_name = String(form.get("full_name") ?? "").trim();
  if (full_name.length < 2) back("error", "Enter your full name.");
  const db = await createClient();
  const { error } = await db.from("profiles").update({ full_name, phone: String(form.get("phone") ?? "").trim() || null }).eq("id", me.id);
  if (error) back("error", "Could not save.");
  revalidatePath("/", "layout");
  back("ok", "Profile saved.");
}

export async function changePassword(form: FormData) {
  await requireUser();
  const password = String(form.get("password") ?? "");
  if (password.length < 8) back("error", "Use at least 8 characters.");
  if (password !== form.get("confirm")) back("error", "The passwords do not match.");
  const db = await createClient();
  const { error } = await db.auth.updateUser({ password });
  if (error) back("error", error.message);
  back("ok", "Password changed.");
}

export async function signOutEverywhere() {
  const db = await createClient();
  await db.auth.signOut({ scope: "global" });
  redirect("/login");
}
