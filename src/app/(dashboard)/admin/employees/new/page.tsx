import { companyContext, manageable, orgLists, requireStaff } from "@/lib/staff";
import { EmployeeForm } from "../employee-form";

export default async function NewEmployeePage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requireStaff();
  const { db, orgId } = await companyContext(me, (await searchParams).org);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Add person</h1>
      <EmployeeForm org={orgId} roles={manageable(me.role)} {...await orgLists(db, orgId)} />
    </div>
  );
}
