import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { optString } from "@/lib/validate";
import { badRequest, notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    const db = getDb();
    const team = db
      .prepare("SELECT * FROM teams WHERE id = ? AND deleted_at IS NULL")
      .get(id) as { name: string; description: string } | undefined;
    if (!team) throw notFound("Team");
    const body = await req.json().catch(() => ({}));
    const name = optString(body.name, team.name, 200);
    const description = optString(body.description, team.description, 1000);
    db.prepare("UPDATE teams SET name = ?, description = ?, updated_at = ? WHERE id = ?")
      .run(name, description, nowIso(), id);
    audit(session, "team.update", "team", id, name);
    return ok({ id });
  });
}

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const userId = optString(body.userId, "", 100);
    if (!userId) throw badRequest("userId is required");
    const db = getDb();
    const exists = db
      .prepare("SELECT id FROM team_members WHERE team_id = ? AND user_id = ?")
      .get(id, userId);
    if (exists) throw badRequest("User is already in this team");
    db.prepare(
      "INSERT INTO team_members (id, team_id, user_id, created_at) VALUES (?, ?, ?, ?)"
    ).run(uid(), id, userId, nowIso());
    audit(session, "team.member_add", "team", id, userId);
    return ok({ id }, 201);
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    const userId = req.nextUrl.searchParams.get("userId");
    const db = getDb();
    if (userId) {
      db.prepare("DELETE FROM team_members WHERE team_id = ? AND user_id = ?")
        .run(id, userId);
      audit(session, "team.member_remove", "team", id, userId);
    } else {
      db.prepare("UPDATE teams SET deleted_at = ?, updated_at = ? WHERE id = ?")
        .run(nowIso(), nowIso(), id);
      audit(session, "team.delete", "team", id);
    }
    return ok({ id });
  });
}
