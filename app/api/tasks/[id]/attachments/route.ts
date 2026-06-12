import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

const MAX_BYTES = 10 * 1024 * 1024;
const UPLOAD_ROOT = path.join(process.cwd(), "data", "uploads");

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const task = getDb()
      .prepare("SELECT id FROM tasks WHERE id = ? AND deleted_at IS NULL")
      .get(id);
    if (!task) throw notFound("Task");

    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw badRequest("No file in form data");
    if (file.size === 0 || file.size > MAX_BYTES) {
      throw badRequest("File must be between 1 byte and 10 MB");
    }
    const safeName = file.name.replace(/[^\w.\-() ]/g, "_").slice(0, 150);
    const attachmentId = uid();
    const dir = path.join(UPLOAD_ROOT, id);
    fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, `${attachmentId}-${safeName}`);
    fs.writeFileSync(filePath, Buffer.from(await file.arrayBuffer()));

    getDb()
      .prepare(
        `INSERT INTO task_attachments (id, task_id, user_id, filename, path, size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(attachmentId, id, session.uid, safeName, filePath, file.size, nowIso());
    return ok({ id: attachmentId }, 201);
  });
}
