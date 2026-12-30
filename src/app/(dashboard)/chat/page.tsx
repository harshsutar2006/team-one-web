import { Chat } from "@/components/chat/chat";
import { requireUser } from "@/lib/auth";

export default async function ChatPage() {
  const me = await requireUser();
  if (!me.organization_id) return <p className="card">Chat is for company accounts. A super admin does not belong to a company.</p>;
  return <Chat meId={me.id} orgId={me.organization_id} />;
}
