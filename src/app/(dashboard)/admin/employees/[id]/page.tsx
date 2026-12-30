import { notFound } from "next/navigation";
import { manageable, orgLists, requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { EmployeeForm } from "../employee-form";

export default async function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const db = await createClient();
  const { data: employee } = await db.from("profiles").select("*").eq("id", (await params).id).maybeSingle();
  if (!employee?.organization_id || employee.id === me.id || !manageable(me.role).includes(employee.role)) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Edit {employee.full_name}</h1>
      <EmployeeForm org={employee.organization_id} roles={manageable(me.role)} employee={employee}
        {...await orgLists(db, employee.organization_id)} />
    </div>
  );
}
