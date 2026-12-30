import { saveRecord } from "@/app/(dashboard)/admin/records";

export type Field = { name: string; label: string; type?: "text" | "date"; options?: { id: string; name: string }[] };
type Row = { id: string } & Record<string, unknown>;
type Props = { title: string; table: string; org: string; fields: Field[]; rows: Row[] };

const input = "min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm";

function Inputs({ fields, row }: { fields: Field[]; row?: Row }) {
  return fields.map((f) => {
    const value = String(row?.[f.name] ?? "");
    return f.options ? (
      <select key={f.name} name={f.name} defaultValue={value} aria-label={f.label} className={input}>
        <option value="">No {f.label.toLowerCase()}</option>
        {f.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    ) : (
      <input key={f.name} name={f.name} type={f.type ?? "text"} defaultValue={value} placeholder={f.label} aria-label={f.label} required className={input} />
    );
  });
}

export function Records({ title, table, org, fields, rows }: Props) {
  const hidden = <><input type="hidden" name="table" value={table} /><input type="hidden" name="org" value={org} /></>;
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">{title}</h2>
      <form action={saveRecord} className="flex flex-wrap gap-2">
        {hidden}<Inputs fields={fields} />
        <button className="rounded-lg bg-violet-600 px-4 py-2 text-sm">Add</button>
      </form>
      {!rows.length && <p className="text-sm text-slate-500">Nothing added yet.</p>}
      {rows.map((row) => (
        <div key={JSON.stringify(row)} className="flex flex-wrap items-start gap-2 border-t border-slate-800 pt-3">
          <form action={saveRecord} className="flex flex-1 flex-wrap gap-2">
            {hidden}<input type="hidden" name="id" value={row.id} /><Inputs fields={fields} row={row} />
            <button className="rounded-lg bg-slate-800 px-3 py-2 text-sm">Save</button>
          </form>
          <details className="text-sm">
            <summary className="cursor-pointer py-2 text-red-400">Delete</summary>
            <form action={saveRecord}>
              {hidden}<input type="hidden" name="id" value={row.id} />
              <button name="intent" value="delete" className="rounded-lg bg-red-600 px-3 py-1">Confirm</button>
            </form>
          </details>
        </div>
      ))}
    </section>
  );
}

export function CompanyPicker({ companies, org }: { companies: { id: string; name: string }[]; org: string }) {
  if (!companies.length) return null;
  return (
    <form className="flex gap-2">
      <select name="org" defaultValue={org} aria-label="Company" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm">
        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className="rounded-lg bg-slate-800 px-4 py-2 text-sm">Switch</button>
    </form>
  );
}
