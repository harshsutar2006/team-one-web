// Temporary home page. Step 3 replaces it with the dashboard.
import { requireUser } from "@/lib/auth";
import { logout } from "./(auth)/actions";

export default async function Home() {
  const user = await requireUser();
  return (
    <main className="min-h-screen space-y-4 bg-[#0B0F19] p-8 text-slate-100">
      <h1 className="text-2xl font-semibold">Welcome, {user.full_name}</h1>
      <p>Role: {user.role}</p>
      <form action={logout}><button className="rounded-lg bg-slate-800 px-4 py-2">Log out</button></form>
    </main>
  );
}
