"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function toggleAttendance(kind: "in" | "out"): Promise<{ error?: string }> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc(kind === "in" ? "check_in" : "check_out");
  if (error) return { error: error.message };
  revalidatePath("/");
  revalidatePath("/attendance");
  return {};
}
