import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { optBool } from "@/lib/validate";
import { notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    const db = getDb();
    const server = db
      .prepare("SELECT id, name FROM servers WHERE id = ? AND deleted_at IS NULL")
      .get(id) as { id: string; name: string } | undefined;
    if (!server) throw notFound("Server");
    const body = await req.json().catch(() => ({}));
    if (body.monitor !== undefined) {
      db.prepare("UPDATE servers SET monitor = ?, updated_at = ? WHERE id = ?")
        .run(optBool(body.monitor) ? 1 : 0, nowIso(), id);
    }
    audit(session, "server.update", "server", id, server.name);
    return ok({ id });
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    getDb()
      .prepare("UPDATE servers SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), id);
    audit(session, "server.delete", "server", id);
    return ok({ id });
  });
}
