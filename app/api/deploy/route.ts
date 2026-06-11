import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { optString, reqString } from "@/lib/validate";
import { forbidden, notFound } from "@/lib/errors";
import { createDeployment, startDeployment } from "@/lib/deploy/runner";

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const body = await req.json().catch(() => ({}));
    const targetId = reqString(body.targetId, "Target", 100);
    const message = optString(body.message, "", 500);

    const target = getDb()
      .prepare("SELECT id, project_id FROM deploy_targets WHERE id = ? AND deleted_at IS NULL")
      .get(targetId) as { id: string; project_id: string } | undefined;
    if (!target) throw notFound("Deploy target");
    if (!canAccessProject(session, target.project_id)) throw forbidden();

    const deploymentId = createDeployment(targetId, session.uid, message);
    startDeployment(deploymentId);
    return ok({ deploymentId }, 201);
  });
}
