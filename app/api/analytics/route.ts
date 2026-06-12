import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { buildAnalytics } from "@/lib/reports";

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const days = Number(req.nextUrl.searchParams.get("days") ?? 30) || 30;
    return ok(buildAnalytics(Math.min(days, 365)));
  });
}
