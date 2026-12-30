import { CompanyPicker, Records } from "@/components/admin/records";
import { companyContext, requireStaff } from "@/lib/staff";

export default async function OrganizationPage({ searchParams }: { searchParams: Promise<{ org?: string; error?: string }> }) {
  const me = await requireStaff();
  const { org, error } = await searchParams;
  const { db, companies, orgId } = await companyContext(me, org);
  const [departments, designations, teams, managers] = await Promise.all([
    db.from("departments").select("*").eq("organization_id", orgId).order("name"),
    db.from("designations").select("*").eq("organization_id", orgId).order("title"),
    db.from("teams").select("*").eq("organization_id", orgId).order("name"),
    db.from("profiles").select("id, full_name").eq("organization_id", orgId).eq("role", "manager").eq("is_active", true),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Organization</h1>
      <CompanyPicker companies={companies} org={orgId} />
      {error && <p role="alert" className="text-red-400">{error}</p>}
      <Records title="Departments" table="departments" org={orgId} rows={departments.data ?? []}
        fields={[{ name: "name", label: "Department name" }]} />
      <Records title="Designations" table="designations" org={orgId} rows={designations.data ?? []}
        fields={[{ name: "title", label: "Designation title" }]} />
      <Records title="Teams" table="teams" org={orgId} rows={teams.data ?? []} fields={[
        { name: "name", label: "Team name" },
        { name: "department_id", label: "Department", options: departments.data ?? [] },
        { name: "manager_id", label: "Manager", options: (managers.data ?? []).map((m) => ({ id: m.id, name: m.full_name })) },
      ]} />
    </div>
  );
}
