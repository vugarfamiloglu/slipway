import { NextRequest } from "next/server";
import fs from "node:fs";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const row = getDb()
      .prepare("SELECT filename, path FROM task_attachments WHERE id = ?")
      .get(id) as { filename: string; path: string } | undefined;
    if (!row || !fs.existsSync(row.path)) throw notFound("Attachment");
    const buffer = fs.readFileSync(row.path);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${row.filename}"`,
      },
    });
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    const row = getDb()
      .prepare("SELECT path FROM task_attachments WHERE id = ?")
      .get(id) as { path: string } | undefined;
    if (row) {
      getDb().prepare("DELETE FROM task_attachments WHERE id = ?").run(id);
      fs.rmSync(row.path, { force: true });
    }
    return ok({ id });
  });
}
