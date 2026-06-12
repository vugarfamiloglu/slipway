import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { reqString } from "@/lib/validate";
import { notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const task = getDb()
      .prepare("SELECT id FROM tasks WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!task) throw notFound("Task");
    const body = await req.json().catch(() => ({}));
    const text = reqString(body.body, "Comment", 3000);
    const commentId = uid();
    getDb()
      .prepare(
        "INSERT INTO task_comments (id, task_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)"
      )
      .run(commentId, id, session.uid, text, nowIso());
    return ok({ id: commentId }, 201);
  });
}
