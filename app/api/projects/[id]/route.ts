import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireAnyUser, requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { canAccessProject, getProjectSummary } from "@/lib/queries";
import { oneOf, optBool, optInt, optString } from "@/lib/validate";
import { forbidden, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
const STATUSES = ["planning", "active", "paused", "done"] as const;

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();
    const project = getProjectSummary(id);
    if (!project) throw notFound("Project");
    return ok(project);
  });
}

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(id) as Record<string, unknown> | undefined;
    if (!existing) throw notFound("Project");

    const body = await req.json().catch(() => ({}));

    // Developers may only toggle auto-commit; admins can edit everything.
    if (session.role === "admin") {
      const name = optString(body.name, String(existing.name), 200);
      const description = optString(
        body.description,
        String(existing.description),
        2000
      );
      const status =
        body.status !== undefined
          ? oneOf(body.status, "Status", STATUSES)
          : (existing.status as string);
      const repoPath =
        body.repoPath !== undefined
          ? optString(body.repoPath, "", 1000)
          : (existing.repo_path as string);
      const investorId =
        body.investorId !== undefined
          ? optString(body.investorId, "", 100) || null
          : (existing.investor_id as string | null);
      const progress = optInt(
        body.progress,
        "Progress",
        0,
        100,
        existing.progress as number
      );
      db.prepare(
        `UPDATE projects SET name = ?, description = ?, status = ?, repo_path = ?,
         investor_id = ?, progress = ?, updated_at = ? WHERE id = ?`
      ).run(name, description, status, repoPath, investorId, progress, nowIso(), id);
    }

    if (body.autoCommit !== undefined) {
      const autoCommit = optBool(body.autoCommit, false);
      db.prepare("UPDATE projects SET auto_commit = ?, updated_at = ? WHERE id = ?")
        .run(autoCommit ? 1 : 0, nowIso(), id);
    }
    if (body.autoCommitInterval !== undefined) {
      const interval = optInt(body.autoCommitInterval, "Interval", 15, 600, 45);
      db.prepare(
        "UPDATE projects SET auto_commit_interval = ?, updated_at = ? WHERE id = ?"
      ).run(interval, nowIso(), id);
    }
    if (session.role === "admin" && body.teamId !== undefined) {
      const teamId = optString(body.teamId, "", 100) || null;
      db.prepare("UPDATE projects SET team_id = ?, updated_at = ? WHERE id = ?")
        .run(teamId, nowIso(), id);
    }
    return ok(getProjectSummary(id));
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!existing) throw notFound("Project");
    db.prepare("UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), id);
    return ok({ id });
  });
}
