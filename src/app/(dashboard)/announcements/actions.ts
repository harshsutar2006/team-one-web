"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { companyContext, requireStaff } from "@/lib/staff";

export async function changeAnnouncement(form: FormData) {
  const me = await requireStaff();
  const { db, orgId } = await companyContext(me, String(form.get("org")));
  const intent = String(form.get("intent"));
  const id = String(form.get("id") ?? "");
  let error;
  if (intent === "create") {
    const row = z.object({ title: z.string().trim().min(2).max(150), body: z.string().trim().min(2).max(2000) })
      .parse(Object.fromEntries(form));
    ({ error } = await db.from("announcements").insert({
      ...row, is_pinned: form.get("is_pinned") === "on", organization_id: orgId, created_by: me.id,
    }));
  } else if (intent === "delete") {
    ({ error } = await db.from("announcements").delete().eq("id", id).eq("organization_id", orgId));
  } else {
    ({ error } = await db.from("announcements").update({ is_pinned: intent === "pin" }).eq("id", id).eq("organization_id", orgId));
  }
  if (error) throw new Error(error.message);
  revalidatePath("/announcements");
  revalidatePath("/");
}
