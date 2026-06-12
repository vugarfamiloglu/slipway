import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { badRequest } from "@/lib/errors";

export async function POST(): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const db = getDb();
    const active = db
      .prepare(
        "SELECT id, paused_at FROM work_sessions WHERE user_id = ? AND ended_at IS NULL"
      )
      .get(session.uid) as { id: string; paused_at: string | null } | undefined;
    if (!active) throw badRequest("No active session");
    if (active.paused_at) throw badRequest("Session is already paused");
    db.prepare("UPDATE work_sessions SET paused_at = ? WHERE id = ?")
      .run(nowIso(), active.id);
    return ok({ id: active.id, paused: true });
  });
}
