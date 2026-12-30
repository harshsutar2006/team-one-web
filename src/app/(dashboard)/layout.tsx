import { Shell } from "@/components/layout/shell";
import { requireUser } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <Shell id={user.id} name={user.full_name} role={user.role}>{children}</Shell>;
}
