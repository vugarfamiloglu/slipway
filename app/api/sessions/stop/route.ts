import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { optString } from "@/lib/validate";
import { badRequest } from "@/lib/errors";
import { stopWatcher } from "@/lib/watcher";

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const body = await req.json().catch(() => ({}));
    const summary = optString(body.summary, "", 2000);

    const db = getDb();
    const active = db
      .prepare(
        "SELECT id, project_id FROM work_sessions WHERE user_id = ? AND ended_at IS NULL"
      )
      .get(session.uid) as { id: string; project_id: string } | undefined;
    if (!active) throw badRequest("No active session to stop");

    db.prepare(
      "UPDATE work_sessions SET ended_at = ?, summary = ? WHERE id = ?"
    ).run(nowIso(), summary, active.id);

    // Only detach the watcher if nobody else is still on watch for this project.
    const others = db
      .prepare(
        "SELECT COUNT(*) AS c FROM work_sessions WHERE project_id = ? AND ended_at IS NULL"
      )
      .get(active.project_id) as { c: number };
    if (others.c === 0) await stopWatcher(active.project_id);

    return ok({ id: active.id });
  });
}
