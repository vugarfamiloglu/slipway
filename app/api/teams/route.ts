import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { optString, reqString } from "@/lib/validate";
import { audit } from "@/lib/audit";

export async function GET(): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const db = getDb();
    const teams = db
      .prepare(
        "SELECT id, name, description, created_at FROM teams WHERE deleted_at IS NULL ORDER BY created_at"
      )
      .all() as { id: string }[];
    const withMembers = teams.map((team) => ({
      ...team,
      members: db
        .prepare(
          `SELECT u.id, u.display_name FROM team_members m
           JOIN users u ON u.id = m.user_id
           WHERE m.team_id = ? AND u.deleted_at IS NULL`
        )
        .all(team.id),
    }));
    return ok(withMembers);
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const body = await req.json().catch(() => ({}));
    const name = reqString(body.name, "Team name", 200);
    const description = optString(body.description, "", 1000);
    const at = nowIso();
    const id = uid();
    getDb()
      .prepare(
        "INSERT INTO teams (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
      )
      .run(id, name, description, at, at);
    audit(session, "team.create", "team", id, name);
    return ok({ id }, 201);
  });
}
