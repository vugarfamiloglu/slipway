import { cookies } from "next/headers";
import {
  COOKIE_NAME,
  verifySessionToken,
  type Role,
  type SessionPayload,
} from "./session";
import { forbidden, unauthorized } from "./errors";
import { getDb, nowIso } from "./db";

function isRevoked(sid: string): boolean {
  const row = getDb()
    .prepare("SELECT revoked_at FROM auth_sessions WHERE id = ?")
    .get(sid) as { revoked_at: string | null } | undefined;
  if (!row) return false;
  if (row.revoked_at) return true;
  getDb()
    .prepare("UPDATE auth_sessions SET last_seen = ? WHERE id = ?")
    .run(nowIso(), sid);
  return false;
}

export async function currentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (session?.sid && isRevoked(session.sid)) return null;
  return session;
}

export async function requireRole(roles: Role[]): Promise<SessionPayload> {
  const session = await currentSession();
  if (!session) throw unauthorized();
  if (!roles.includes(session.role)) throw forbidden();
  return session;
}

export async function requireAnyUser(): Promise<SessionPayload> {
  const session = await currentSession();
  if (!session) throw unauthorized();
  return session;
}
