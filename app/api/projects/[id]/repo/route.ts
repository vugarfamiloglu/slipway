import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { getRepoInfo } from "@/lib/git-info";
import { forbidden, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();
    const project = getDb()
      .prepare("SELECT repo_path FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(id) as { repo_path: string } | undefined;
    if (!project) throw notFound("Project");
    return ok(await getRepoInfo(project.repo_path));
  });
}
