import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireAnyUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const db = getDb();
    if (req.nextUrl.searchParams.get("count") === "1") {
      const row = db
        .prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read = 0")
        .get(session.uid) as { c: number };
      return ok({ unread: row.c });
    }
    const list = db
      .prepare(
        `SELECT id, kind, title, body, link, read, created_at
         FROM notifications WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 30`
      )
      .all(session.uid);
    return ok(list);
  });
}

export async function PATCH(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const body = await req.json().catch(() => ({}));
    const db = getDb();
    if (typeof body.id === "string" && body.id) {
      db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?")
        .run(body.id, session.uid);
    } else {
      db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(session.uid);
    }
    return ok({ done: true });
  });
}
