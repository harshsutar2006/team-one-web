import { CompanyPicker } from "@/components/admin/records";
import { requireUser } from "@/lib/auth";
import { companyContext, orgLists } from "@/lib/staff";
import { roleLabel } from "@/lib/utils";
import { changeGroup } from "./actions";

const input = "rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ org?: string; error?: string }> }) {
  const me = await requireUser();
  const params = await searchParams;
  const { db, companies, orgId } = await companyContext(me, params.org);
  const staff = ["super_admin", "admin", "hr"].includes(me.role);
  const [groups, members, people, lists] = await Promise.all([
    db.from("groups").select("*").eq("organization_id", orgId).order("name"),
    db.from("group_members").select("*"),
    db.from("profiles").select("id, full_name, is_active").eq("organization_id", orgId).order("full_name"),
    orgLists(db, orgId),
  ]);
  const nameOf = (id: string) => people.data?.find((p) => p.id === id)?.full_name ?? "Unknown";
  const hidden = (groupId?: string, userId?: string) => (
    <>
      <input type="hidden" name="org" value={orgId} />
      {groupId && <input type="hidden" name="group_id" value={groupId} />}
      {userId && <input type="hidden" name="user_id" value={userId} />}
    </>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Groups</h1>
      <CompanyPicker companies={companies} org={orgId} />
      {params.error && <p role="alert" className="text-red-400">{params.error}</p>}
      {staff && (
        <form action={changeGroup} className="card flex flex-wrap gap-2">
          {hidden()}
          <input name="name" placeholder="Group name" required minLength={2} maxLength={80} className={input} />
          <input name="description" placeholder="Description" maxLength={300} className={`${input} flex-1`} />
          <select name="group_type" className={input} aria-label="Group type">
            <option value="project">Project</option><option value="department">Department</option>
          </select>
          <select name="department_id" className={input} aria-label="Department">
            <option value="">No department</option>
            {lists.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <button name="intent" value="create" className="rounded-lg bg-violet-600 px-4 py-2 text-sm">Create group</button>
        </form>
      )}
      {!groups.data?.length && <p className="text-slate-500">You are not in any group yet.</p>}
      {groups.data?.map((g) => {
        const list = (members.data ?? []).filter((m) => m.group_id === g.id);
        const canManage = staff || list.some((m) => m.user_id === me.id && m.role === "admin");
        const others = (people.data ?? []).filter((p) => p.is_active && !list.some((m) => m.user_id === p.id));
        return (
          <section key={g.id} className="card space-y-2">
            <h2 className="font-semibold">{g.name}</h2>
            <p className="text-sm text-slate-400">{roleLabel(g.group_type)} · {list.length} members{g.description && ` · ${g.description}`}</p>
            {list.map((m) => (
              <div key={m.user_id} className="flex flex-wrap justify-between gap-2 border-t border-slate-800 pt-2 text-sm">
                <span>{nameOf(m.user_id)} {m.role === "admin" && <span className="text-violet-400">(group admin)</span>}</span>
                {canManage && (
                  <form action={changeGroup} className="flex gap-3">
                    {hidden(g.id, m.user_id)}
                    <button name="intent" value={m.role === "admin" ? "member" : "admin"} className="text-violet-400">
                      {m.role === "admin" ? "Remove admin" : "Make admin"}
                    </button>
                    <button name="intent" value="remove" className="text-red-400">Remove</button>
                  </form>
                )}
              </div>
            ))}
            {canManage && (
              <form action={changeGroup} className="flex gap-2">
                {hidden(g.id)}
                <select name="user_id" className={input} aria-label="Person">
                  <option value="">Choose a person</option>
                  {others.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
                <button name="intent" value="add" className="rounded-lg bg-slate-800 px-4 py-2 text-sm">Add</button>
              </form>
            )}
            {staff && (
              <details className="text-sm">
                <summary className="cursor-pointer text-red-400">Delete group</summary>
                <form action={changeGroup} className="mt-2">
                  {hidden(g.id)}
                  <p className="mb-2 text-slate-400">This also deletes the group’s chat messages.</p>
                  <button name="intent" value="delete" className="rounded-lg bg-red-600 px-3 py-1">Confirm delete</button>
                </form>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}
