import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { createDeployment, startDeployment, ROLLBACK_MESSAGE } from "@/lib/deploy/runner";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const dep = getDb()
      .prepare("SELECT project_id, target_id, kind FROM deployments WHERE id = ?")
      .get(id) as { project_id: string; target_id: string; kind: string } | undefined;
    if (!dep) throw notFound("Deployment");
    if (!canAccessProject(session, dep.project_id)) throw forbidden();
    if (dep.kind !== "ssh") {
      throw badRequest("Rollback is supported for SSH upload targets with snapshots");
    }
    const deploymentId = createDeployment(dep.target_id, session.uid, ROLLBACK_MESSAGE);
    startDeployment(deploymentId);
    audit(session, "deploy.rollback", "deployment", id);
    return ok({ deploymentId }, 201);
  });
}
