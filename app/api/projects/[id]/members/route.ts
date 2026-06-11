import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { reqString } from "@/lib/validate";
import { badRequest, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const userId = reqString(body.userId, "User", 100);

    const db = getDb();
    const project = db
      .prepare("SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!project) throw notFound("Project");
    const user = db
      .prepare(
        "SELECT id FROM users WHERE id = ? AND role = 'developer' AND deleted_at IS NULL"
      )
      .get(userId);
    if (!user) throw badRequest("User must be an active developer");

    const exists = db
      .prepare("SELECT id FROM project_members WHERE project_id = ? AND user_id = ?")
      .get(id, userId);
    if (exists) throw badRequest("Developer is already on this project");

    db.prepare(
      "INSERT INTO project_members (id, project_id, user_id, created_at) VALUES (?, ?, ?, ?)"
    ).run(uid(), id, userId, nowIso());
    return ok({ projectId: id, userId }, 201);
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const userId = req.nextUrl.searchParams.get("userId") ?? "";
    if (!userId) throw badRequest("userId query parameter is required");
    getDb()
      .prepare("DELETE FROM project_members WHERE project_id = ? AND user_id = ?")
      .run(id, userId);
    return ok({ projectId: id, userId });
  });
}
