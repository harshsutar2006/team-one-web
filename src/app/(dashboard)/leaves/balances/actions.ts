"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { companyContext, requireStaff } from "@/lib/staff";

export async function saveBalance(form: FormData) {
  const me = await requireStaff();
  const { db, orgId } = await companyContext(me, String(form.get("org")));
  const row = z.object({
    user_id: z.guid(), year: z.coerce.number().int().min(2020).max(2100),
    leave_type: z.enum(["casual", "sick", "earned", "unpaid"]), allocated_days: z.coerce.number().min(0).max(366),
  }).parse(Object.fromEntries(form));
  const { error } = await db.from("leave_balances")
    .upsert({ ...row, organization_id: orgId }, { onConflict: "user_id,year,leave_type" });
  if (error) throw new Error("Could not save. You cannot set your own balance.");
  revalidatePath("/leaves/balances");
  redirect(`/leaves/balances?org=${orgId}`);
}
