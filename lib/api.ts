import { NextResponse } from "next/server";
import { ApiError } from "./errors";

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data, error: null }, { status });
}

export function fail(error: string, status = 400): NextResponse {
  return NextResponse.json({ ok: false, data: null, error }, { status });
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return fail(e.message, e.status);
    console.error("[slipway:api]", e);
    const message = e instanceof Error ? e.message : "Internal server error";
    return fail(message, 500);
  }
}
