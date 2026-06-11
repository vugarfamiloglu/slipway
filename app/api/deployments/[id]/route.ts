import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { forbidden, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const deployment = getDb()
      .prepare(
        `SELECT d.*, t.name AS targetName, p.name AS projectName
         FROM deployments d
         JOIN deploy_targets t ON t.id = d.target_id
         JOIN projects p ON p.id = d.project_id
         WHERE d.id = ?`
      )
      .get(id) as { project_id: string } | undefined;
    if (!deployment) throw notFound("Deployment");
    if (!canAccessProject(session, deployment.project_id)) throw forbidden();
    return ok(deployment);
  });
}
