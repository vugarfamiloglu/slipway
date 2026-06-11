import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { forbidden } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();

    const db = getDb();
    const events = db
      .prepare(
        `SELECT fe.id, fe.project_id, fe.event, fe.path, fe.at,
                u.display_name AS userName
         FROM file_events fe
         LEFT JOIN users u ON u.id = fe.user_id
         WHERE fe.project_id = ?
         ORDER BY fe.at DESC LIMIT 100`
      )
      .all(id);

    const deployments = db
      .prepare(
        `SELECT d.id, d.project_id, d.target_id, d.kind, d.status, d.message,
                d.started_at, d.finished_at, '' AS log,
                t.name AS targetName, u.display_name AS userName
         FROM deployments d
         JOIN deploy_targets t ON t.id = d.target_id
         LEFT JOIN users u ON u.id = d.user_id
         WHERE d.project_id = ?
         ORDER BY d.started_at DESC LIMIT 20`
      )
      .all(id);

    return ok({ events, deployments });
  });
}
