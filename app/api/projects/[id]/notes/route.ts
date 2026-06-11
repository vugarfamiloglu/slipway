import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { reqString } from "@/lib/validate";
import { forbidden } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();
    const notes = getDb()
      .prepare(
        `SELECT n.*, u.display_name AS userName
         FROM notes n JOIN users u ON u.id = n.user_id
         WHERE n.project_id = ? ORDER BY n.created_at DESC LIMIT 50`
      )
      .all(id);
    return ok(notes);
  });
}

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    if (!canAccessProject(session, id)) throw forbidden();
    const body = await req.json().catch(() => ({}));
    const text = reqString(body.body, "Note", 5000);
    const noteId = uid();
    getDb()
      .prepare(
        "INSERT INTO notes (id, project_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)"
      )
      .run(noteId, id, session.uid, text, nowIso());
    return ok({ id: noteId }, 201);
  });
}
