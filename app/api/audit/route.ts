import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
    const db = getDb();
    const rows = q
      ? db
          .prepare(
            `SELECT * FROM audit_logs
             WHERE action LIKE ? OR user_name LIKE ? OR entity LIKE ?
             ORDER BY at DESC LIMIT 200`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`)
      : db.prepare("SELECT * FROM audit_logs ORDER BY at DESC LIMIT 200").all();
    return ok(rows);
  });
}
