import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const db = getDb();
    const milestone = db
      .prepare("SELECT id, done FROM milestones WHERE id = ?")
      .get(id) as { id: string; done: number } | undefined;
    if (!milestone) throw notFound("Milestone");

    const body = await req.json().catch(() => ({}));
    const done =
      body.done !== undefined ? (body.done ? 1 : 0) : milestone.done === 1 ? 0 : 1;
    db.prepare("UPDATE milestones SET done = ? WHERE id = ?").run(done, id);
    return ok({ id, done });
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    getDb().prepare("DELETE FROM milestones WHERE id = ?").run(id);
    return ok({ id });
  });
}
