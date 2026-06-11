import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { forbidden, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const db = getDb();
    const target = db
      .prepare("SELECT id, project_id FROM deploy_targets WHERE id = ? AND deleted_at IS NULL")
      .get(id) as { id: string; project_id: string } | undefined;
    if (!target) throw notFound("Deploy target");
    if (!canAccessProject(session, target.project_id)) throw forbidden();

    db.prepare("UPDATE deploy_targets SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), id);
    return ok({ id });
  });
}
