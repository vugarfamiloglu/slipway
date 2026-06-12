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
        "SELECT id, paused_at, paused_ms FROM work_sessions WHERE user_id = ? AND ended_at IS NULL"
      )
      .get(session.uid) as
      | { id: string; paused_at: string | null; paused_ms: number }
      | undefined;
    if (!active) throw badRequest("No active session");
    if (!active.paused_at) throw badRequest("Session is not paused");
    const pausedMs =
      active.paused_ms + (Date.now() - new Date(active.paused_at).getTime());
    db.prepare("UPDATE work_sessions SET paused_at = NULL, paused_ms = ? WHERE id = ?")
      .run(pausedMs, active.id);
    return ok({ id: active.id, paused: false });
  });
}
