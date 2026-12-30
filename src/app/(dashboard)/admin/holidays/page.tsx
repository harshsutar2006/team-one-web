import { CompanyPicker, Records } from "@/components/admin/records";
import { companyContext, requireStaff } from "@/lib/staff";

export default async function HolidaysPage({ searchParams }: { searchParams: Promise<{ org?: string; error?: string }> }) {
  const me = await requireStaff();
  const { org, error } = await searchParams;
  const { db, companies, orgId } = await companyContext(me, org);
  const { data } = await db.from("holidays").select("*").eq("organization_id", orgId).order("holiday_date");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Holidays</h1>
      <CompanyPicker companies={companies} org={orgId} />
      {error && <p role="alert" className="text-red-400">{error}</p>}
      <Records title="Company holidays" table="holidays" org={orgId} rows={data ?? []}
        fields={[{ name: "holiday_date", label: "Date", type: "date" }, { name: "name", label: "Holiday name" }]} />
    </div>
  );
}
