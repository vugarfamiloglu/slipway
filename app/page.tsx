import { redirect } from "next/navigation";
import { currentSession } from "@/lib/auth";

const HOME_BY_ROLE: Record<string, string> = {
  admin: "/admin",
  developer: "/dev",
  investor: "/investor",
};

export default async function RootPage() {
  const session = await currentSession();
  if (!session) redirect("/login");
  redirect(HOME_BY_ROLE[session.role] ?? "/login");
}
