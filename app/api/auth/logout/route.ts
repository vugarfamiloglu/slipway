import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/session";

export async function POST(): Promise<Response> {
  const res = NextResponse.json({ ok: true, data: null, error: null });
  res.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
