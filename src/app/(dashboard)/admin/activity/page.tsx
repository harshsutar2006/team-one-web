import { CompanyPicker } from "@/components/admin/records";
import { companyContext, requireStaff } from "@/lib/staff";

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requireStaff();
  const { db, companies, orgId } = await companyContext(me, (await searchParams).org);
  const [logs, people] = await Promise.all([
    db.from("activity_logs").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(100),
    db.from("profiles").select("id, full_name"),
  ]);
  const name = (id: string | null) => people.data?.find((p) => p.id === id)?.full_name ?? "Unknown";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Activity log</h1>
      <CompanyPicker companies={companies} org={orgId} />
      <div className="card text-sm">
        {!logs.data?.length && <p className="text-slate-500">No activity yet.</p>}
        {logs.data?.map((l) => (
          <p key={l.id} className="border-t border-slate-800 py-2 first:border-0">
            <span className="text-slate-500">{new Date(l.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
            {" · "}{name(l.actor_id)} · {l.action} · {l.entity.replace(/_/g, " ")}
          </p>
        ))}
      </div>
    </div>
  );
}
