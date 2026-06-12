import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireAnyUser } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import { audit } from "@/lib/audit";

export async function GET(): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const rows = getDb()
      .prepare(
        `SELECT id, user_agent, ip, created_at, last_seen FROM auth_sessions
         WHERE user_id = ? AND revoked_at IS NULL
         ORDER BY last_seen DESC LIMIT 30`
      )
      .all(session.uid) as Record<string, unknown>[];
    return ok(rows.map((row) => ({ ...row, current: row.id === session.sid })));
  });
}

export async function DELETE(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) throw badRequest("id query parameter is required");
    getDb()
      .prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND user_id = ?")
      .run(nowIso(), id, session.uid);
    audit(session, "device.revoke", "auth_session", id);
    return ok({ id });
  });
}
