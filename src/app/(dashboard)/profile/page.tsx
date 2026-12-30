/* eslint-disable @next/next/no-img-element */
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { roleLabel } from "@/lib/utils";
import { changePassword, saveDetails, signOutEverywhere } from "./actions";
import { AvatarUpload } from "./avatar-upload";

const input = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2";
const button = "rounded-lg bg-violet-600 px-4 py-2";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireUser();
  const { ok, error } = await searchParams;
  const db = await createClient();
  const photo = me.avatar_path ? (await db.storage.from("avatars").createSignedUrl(me.avatar_path, 3600)).data?.signedUrl : null;

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Profile</h1>
      {ok && <p role="status" className="text-emerald-400">{ok}</p>}
      {error && <p role="alert" className="text-red-400">{error}</p>}
      <Card className="flex flex-wrap items-center gap-4">
        {photo ? <img src={photo} alt="Your photo" className="size-20 rounded-full object-cover" />
          : <div className="grid size-20 place-items-center rounded-full bg-slate-800 text-2xl">{me.full_name[0]}</div>}
        <div className="text-sm">
          <p className="font-medium">{me.email}</p>
          <p className="text-slate-400">{roleLabel(me.role)}{me.employee_id && ` · ${me.employee_id}`}</p>
        </div>
        <AvatarUpload userId={me.id} />
      </Card>
      <Card title="Details">
        <form action={saveDetails} className="space-y-3 text-sm">
          <label className="block">Full name<input name="full_name" defaultValue={me.full_name} required minLength={2} className={input} /></label>
          <label className="block">Phone<input name="phone" type="tel" defaultValue={me.phone ?? ""} className={input} /></label>
          <button className={button}>Save</button>
        </form>
      </Card>
      <Card title="Password">
        <form action={changePassword} className="space-y-3 text-sm">
          <label className="block">New password<input name="password" type="password" autoComplete="new-password" required minLength={8} className={input} /></label>
          <label className="block">Repeat it<input name="confirm" type="password" autoComplete="new-password" required minLength={8} className={input} /></label>
          <button className={button}>Change password</button>
        </form>
      </Card>
      <Card title="Security">
        <p className="mb-3 text-sm text-slate-400">Every login also needs an emailed code.</p>
        <form action={signOutEverywhere}><button className="rounded-lg bg-red-600 px-4 py-2 text-sm">Sign out of all devices</button></form>
      </Card>
    </div>
  );
}
