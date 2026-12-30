import { companyContext, requireStaff } from "@/lib/staff";
import { ImportForm } from "./import-form";

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requireStaff();
  const { orgId } = await companyContext(me, (await searchParams).org);
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Import employees</h1>
      <div className="card overflow-x-auto text-sm">
        <p className="mb-2 text-slate-400">Save your sheet as CSV with this first line. The last four columns may be left empty.</p>
        <pre>full_name,email,role,joining_date,employee_id,phone,department,team</pre>
      </div>
      <ImportForm org={orgId} />
    </div>
  );
}
