import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { optString } from "@/lib/validate";
import { badRequest, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const db = getDb();
    const user = db
      .prepare("SELECT id FROM users WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!user) throw notFound("User");

    const displayName = optString(body.displayName, "", 200);
    const editor = optString(body.editor, "", 100);
    const passcode = optString(body.passcode, "", 200);

    if (displayName) {
      db.prepare("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?")
        .run(displayName, nowIso(), id);
    }
    if (typeof body.editor === "string") {
      db.prepare("UPDATE users SET editor = ?, updated_at = ? WHERE id = ?")
        .run(editor, nowIso(), id);
    }
    if (passcode) {
      db.prepare("UPDATE users SET passcode_hash = ?, updated_at = ? WHERE id = ?")
        .run(bcrypt.hashSync(passcode, 10), nowIso(), id);
    }
    return ok({ id });
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    if (id === session.uid) throw badRequest("You cannot remove your own account");
    const db = getDb();
    const user = db
      .prepare("SELECT id FROM users WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!user) throw notFound("User");
    db.prepare("UPDATE users SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), id);
    return ok({ id });
  });
}
