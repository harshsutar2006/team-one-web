// Run: node --env-file=.env.local scripts/seed-users.mjs
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key,
  SEED_BASE_EMAIL: base, SEED_PASSWORD: password } = process.env;
if (!url || !key || !base?.includes("@") || !password || password.length < 8) {
  console.error("Fill the URL, secret key, SEED_BASE_EMAIL and SEED_PASSWORD (8+ characters) in .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

const org = must(await db.from("organizations").select("id").eq("slug", "team-one-demo").single());
const team = must(await db.from("teams").select("id, department_id").eq("organization_id", org.id).eq("name", "Core Team").single());
const existing = must(await db.auth.admin.listUsers({ perPage: 1000 })).users;
const [name, domain] = base.toLowerCase().split("@");

const accounts = [
  ["super_admin", "Super Admin"], ["admin", "Demo Admin"], ["hr", "Demo HR"],
  ["manager", "Demo Manager"], ["employee", "Demo Employee"],
];
for (const [role, full_name] of accounts) {
  const email = `${name}+${role.replace("_", "")}@${domain}`;
  const user = existing.find((u) => u.email === email)
    ?? must(await db.auth.admin.createUser({ email, password, email_confirm: true })).user;
  const inTeam = role === "manager" || role === "employee";
  must(await db.from("profiles").upsert({
    id: user.id, email, full_name, role,
    organization_id: role === "super_admin" ? null : org.id,
    team_id: inTeam ? team.id : null,
    department_id: inTeam ? team.department_id : null,
  }));
  if (role === "manager") must(await db.from("teams").update({ manager_id: user.id }).eq("id", team.id));
  console.log(`${role.padEnd(12)} ${email}`);
}
console.log("Done. The password is your SEED_PASSWORD.");
