import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { collectServerMetrics } from "@/lib/metrics";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    await collectServerMetrics(id);
    const metric = getDb()
      .prepare("SELECT * FROM server_metrics WHERE server_id = ? ORDER BY at DESC LIMIT 1")
      .get(id);
    return ok(metric ?? null);
  });
}
