"use server";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; message?: string };
const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
const COOKIE = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" } as const;

async function sendCode(email: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) console.error("OTP email not sent:", error.message);
  (await cookies()).set("pending_email", email, COOKIE);
}

export async function requestOtp(_: FormState, form: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  await sendCode(email.data);
  redirect("/verify-otp");
}

export async function passwordLogin(_: FormState, form: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(form.get("email"));
  const password = String(form.get("password") ?? "");
  if (!email.success || !password) return { error: "Enter your email and password." };
  // Checked with a throwaway client, so no password-only session reaches the browser.
  const checker = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await checker.auth.signInWithPassword({ email: email.data, password });
  if (error) return { error: "Wrong email or password." };
  await checker.auth.signOut({ scope: "local" });
  await sendCode(email.data);
  redirect("/verify-otp");
}

export async function verifyOtp(_: FormState, form: FormData): Promise<FormState> {
  const store = await cookies();
  const email = store.get("pending_email")?.value;
  if (!email) redirect("/login");
  const token = String(form.get("token") ?? "").trim();
  if (!/^\d{6}$/.test(token)) return { error: "Enter the 6-digit code." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { error: "That code is wrong or has expired." };
  if (!(await getCurrentUser())) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "This account is not active. Contact your admin." };
  }
  store.delete("pending_email");
  redirect("/");
}

export async function resendOtp(): Promise<FormState> {
  const email = (await cookies()).get("pending_email")?.value;
  if (!email) redirect("/login");
  await sendCode(email);
  return { message: "If the account exists, a new code is on its way." };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
