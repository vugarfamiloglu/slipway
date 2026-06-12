import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { oneOf, optString, reqString } from "@/lib/validate";
import { badRequest } from "@/lib/errors";

const ROLES = ["admin", "developer", "investor"] as const;

export async function GET(): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const users = getDb()
      .prepare(
        `SELECT id, username, display_name, role, editor, email, created_at
         FROM users WHERE deleted_at IS NULL ORDER BY created_at ASC`
      )
      .all();
    return ok(users);
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const body = await req.json().catch(() => ({}));
    const username = reqString(body.username, "Username", 100).toLowerCase();
    if (!/^[a-z0-9._-]+$/.test(username)) {
      throw badRequest("Username may only contain letters, digits, dots, dashes");
    }
    const displayName = reqString(body.displayName, "Display name", 200);
    const role = oneOf(body.role, "Role", ROLES);
    const passcode = reqString(body.passcode, "Passcode", 200);
    const editor = optString(body.editor, "", 100);
    const email = optString(body.email, "", 200);

    const db = getDb();
    const exists = db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username);
    if (exists) throw badRequest("Username is already taken");

    const at = nowIso();
    const id = uid();
    db.prepare(
      `INSERT INTO users (id, username, display_name, role, passcode_hash, editor, email, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      username,
      displayName,
      role,
      bcrypt.hashSync(passcode, 10),
      editor,
      email,
      at,
      at
    );
    return ok({ id }, 201);
  });
}
