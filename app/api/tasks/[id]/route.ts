import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { oneOf, optString } from "@/lib/validate";
import { forbidden, notFound } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
const STATUSES = ["todo", "in_progress", "review", "done"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const db = getDb();
    const task = db
      .prepare("SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL")
      .get(id) as Record<string, unknown> | undefined;
    if (!task) throw notFound("Task");

    const body = await req.json().catch(() => ({}));

    if (session.role === "developer") {
      // Developers may only move their own tasks between statuses.
      if (task.assignee_id !== session.uid) throw forbidden();
      const status = oneOf(body.status, "Status", STATUSES);
      db.prepare("UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?")
        .run(status, nowIso(), id);
      return ok({ id, status });
    }

    const title = optString(body.title, String(task.title), 300);
    const details =
      body.details !== undefined
        ? optString(body.details, "", 5000)
        : (task.details as string);
    const status =
      body.status !== undefined
        ? oneOf(body.status, "Status", STATUSES)
        : (task.status as string);
    const priority =
      body.priority !== undefined
        ? oneOf(body.priority, "Priority", PRIORITIES)
        : (task.priority as string);
    const assigneeId =
      body.assigneeId !== undefined
        ? optString(body.assigneeId, "", 100) || null
        : (task.assignee_id as string | null);
    const dueDate =
      body.dueDate !== undefined
        ? optString(body.dueDate, "", 30) || null
        : (task.due_date as string | null);

    db.prepare(
      `UPDATE tasks SET title = ?, details = ?, status = ?, priority = ?,
       assignee_id = ?, due_date = ?, updated_at = ? WHERE id = ?`
    ).run(title, details, status, priority, assigneeId, dueDate, nowIso(), id);
    return ok({ id });
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    getDb()
      .prepare("UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), id);
    return ok({ id });
  });
}
