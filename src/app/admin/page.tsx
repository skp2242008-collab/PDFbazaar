import { getSessionUser } from "@/lib/auth/session";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminPage() {
  const user = await getSessionUser();
  return <AdminShell adminEmail={user?.email || ""} />;
}
