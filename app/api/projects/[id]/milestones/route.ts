import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireAnyUser, requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { optString, reqString } from "@/lib/validate";
import { forbidden, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();
    const milestones = getDb()
      .prepare("SELECT * FROM milestones WHERE project_id = ? ORDER BY created_at ASC")
      .all(id);
    return ok(milestones);
  });
}

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const db = getDb();
    const project = db
      .prepare("SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!project) throw notFound("Project");

    const body = await req.json().catch(() => ({}));
    const title = reqString(body.title, "Milestone title", 300);
    const dueDate = optString(body.dueDate, "", 30) || null;
    const milestoneId = uid();
    db.prepare(
      "INSERT INTO milestones (id, project_id, title, due_date, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(milestoneId, id, title, dueDate, nowIso());
    return ok({ id: milestoneId }, 201);
  });
}
