import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { createSessionToken, COOKIE_NAME, type Role } from "@/lib/session";
import { handle, fail } from "@/lib/api";
import { reqString } from "@/lib/validate";

const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; windowStart: number }>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    attempts.set(key, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    if (isRateLimited(ip)) {
      return fail("Too many attempts — wait a minute and retry", 429);
    }

    const body = await req.json().catch(() => ({}));
    const username = reqString(body.username, "Username", 100).toLowerCase();
    const passcode = reqString(body.passcode, "Passcode", 200);

    const user = getDb()
      .prepare(
        "SELECT id, username, display_name, role, passcode_hash FROM users WHERE username = ? AND deleted_at IS NULL"
      )
      .get(username) as
      | { id: string; display_name: string; role: Role; passcode_hash: string }
      | undefined;

    if (!user || !bcrypt.compareSync(passcode, user.passcode_hash)) {
      return fail("Invalid username or passcode", 401);
    }

    const token = await createSessionToken({
      uid: user.id,
      role: user.role,
      name: user.display_name,
    });
    const res = NextResponse.json({
      ok: true,
      data: { role: user.role, name: user.display_name },
      error: null,
    });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  });
}
