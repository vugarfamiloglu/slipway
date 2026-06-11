import { cookies } from "next/headers";
import {
  COOKIE_NAME,
  verifySessionToken,
  type Role,
  type SessionPayload,
} from "./session";
import { forbidden, unauthorized } from "./errors";

export async function currentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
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
