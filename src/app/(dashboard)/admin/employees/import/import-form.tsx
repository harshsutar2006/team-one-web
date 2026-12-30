"use client";
import { useActionState } from "react";
import { importEmployees } from "./actions";

export function ImportForm({ org }: { org: string }) {
  const [state, action, busy] = useActionState(importEmployees, {});
  return (
    <form action={action} className="card space-y-3 text-sm">
      <input type="hidden" name="org" value={org} />
      <input type="file" name="file" accept=".csv,text/csv" required aria-label="CSV file" />
      <button disabled={busy} className="block rounded-lg bg-violet-600 px-4 py-2 disabled:opacity-50">{busy ? "Importing…" : "Import"}</button>
      {state.results?.map((r, i) => <p key={i} className={r.endsWith("added.") ? "text-emerald-400" : "text-amber-400"}>{r}</p>)}
    </form>
  );
}
