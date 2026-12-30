import { CompanyPicker } from "@/components/admin/records";
import { requireUser } from "@/lib/auth";
import { companyContext } from "@/lib/staff";
import { changeAnnouncement } from "./actions";

const input = "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2";

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requireUser();
  const { db, companies, orgId } = await companyContext(me, (await searchParams).org);
  const canPost = ["super_admin", "admin", "hr"].includes(me.role);
  const { data } = await db.from("announcements").select("*").eq("organization_id", orgId)
    .order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(100);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Announcements</h1>
      <CompanyPicker companies={companies} org={orgId} />
      {canPost && (
        <form action={changeAnnouncement} className="card space-y-3">
          <input type="hidden" name="org" value={orgId} />
          <input name="title" placeholder="Title" required minLength={2} maxLength={150} className={input} />
          <textarea name="body" placeholder="Message" required minLength={2} maxLength={2000} rows={3} className={input} />
          <label className="block text-sm"><input type="checkbox" name="is_pinned" /> Pin to top</label>
          <button name="intent" value="create" className="rounded-lg bg-violet-600 px-5 py-2">Publish</button>
        </form>
      )}
      {!data?.length && <p className="text-slate-500">No announcements yet.</p>}
      {data?.map((a) => (
        <article key={a.id} className="card">
          <h2 className="font-semibold">{a.is_pinned && "📌 "}{a.title}</h2>
          <p className="mt-1 whitespace-pre-wrap text-slate-300">{a.body}</p>
          <p className="mt-2 text-xs text-slate-500">{new Date(a.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
          {canPost && (
            <form action={changeAnnouncement} className="mt-3 flex gap-4 text-sm">
              <input type="hidden" name="org" value={orgId} />
              <input type="hidden" name="id" value={a.id} />
              <button name="intent" value={a.is_pinned ? "unpin" : "pin"} className="text-violet-400">{a.is_pinned ? "Unpin" : "Pin"}</button>
              <button name="intent" value="delete" className="text-red-400">Delete</button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}
