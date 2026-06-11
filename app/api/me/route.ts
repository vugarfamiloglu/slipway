import { handle, ok } from "@/lib/api";
import { requireAnyUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const user = getDb()
      .prepare(
        "SELECT id, username, display_name, role, editor FROM users WHERE id = ? AND deleted_at IS NULL"
      )
      .get(session.uid);
    return ok(user ?? { id: session.uid, display_name: session.name, role: session.role });
  });
}
