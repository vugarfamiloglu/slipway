import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/session";
import { currentSession } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { audit } from "@/lib/audit";

export async function POST(): Promise<Response> {
  const session = await currentSession();
  if (session?.sid) {
    getDb()
      .prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?")
      .run(nowIso(), session.sid);
  }
  if (session) audit(session, "logout", "user", session.uid);
  const res = NextResponse.json({ ok: true, data: null, error: null });
  res.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
