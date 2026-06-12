import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { oneOf, optString } from "@/lib/validate";
import { forbidden, notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { notify, notifyAdmins } from "@/lib/notify";
import type { SessionPayload } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
const STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "review",
  "testing",
  "done",
  "cancelled",
] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;

function recordHistory(
  taskId: string,
  session: SessionPayload,
  field: string,
  oldValue: unknown,
  newValue: unknown
): void {
  if (String(oldValue ?? "") === String(newValue ?? "")) return;
  getDb()
    .prepare(
      `INSERT INTO task_history (id, task_id, user_id, field, old_value, new_value, at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(uid(), taskId, session.uid, field, String(oldValue ?? ""), String(newValue ?? ""), nowIso());
}

function parseHours(value: unknown, current: number | null): number | null {
  if (value === undefined) return current;
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n < 10000 ? Math.round(n * 10) / 10 : current;
}

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const { id } = await ctx.params;
    const db = getDb();
    const task = db
      .prepare(
        `SELECT t.*, p.name AS projectName, u.display_name AS assigneeName
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         LEFT JOIN users u ON u.id = t.assignee_id
         WHERE t.id = ? AND t.deleted_at IS NULL`
      )
      .get(id) as Record<string, unknown> | undefined;
    if (!task) throw notFound("Task");
    if (session.role === "developer" && task.assignee_id !== session.uid) {
      throw forbidden();
    }
    const comments = db
      .prepare(
        `SELECT c.*, u.display_name AS userName FROM task_comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.task_id = ? ORDER BY c.created_at ASC LIMIT 100`
      )
      .all(id);
    const history = db
      .prepare(
        `SELECT h.*, u.display_name AS userName FROM task_history h
         LEFT JOIN users u ON u.id = h.user_id
         WHERE h.task_id = ? ORDER BY h.at DESC LIMIT 50`
      )
      .all(id);
    const attachments = db
      .prepare(
        `SELECT a.id, a.task_id, a.filename, a.size, a.created_at,
                u.display_name AS userName
         FROM task_attachments a LEFT JOIN users u ON u.id = a.user_id
         WHERE a.task_id = ? ORDER BY a.created_at DESC`
      )
      .all(id);
    return ok({ ...task, comments, history, attachments });
  });
}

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
      // Developers move their own tasks and log hours; nothing else.
      if (task.assignee_id !== session.uid) throw forbidden();
      const status =
        body.status !== undefined
          ? oneOf(body.status, "Status", STATUSES)
          : (task.status as string);
      const actual = parseHours(body.actualHours, task.actual_hours as number | null);
      recordHistory(id, session, "status", task.status, status);
      db.prepare(
        "UPDATE tasks SET status = ?, actual_hours = ?, updated_at = ? WHERE id = ?"
      ).run(status, actual, nowIso(), id);
      if (status === "done" && task.status !== "done") {
        notifyAdmins("task", `Task done: ${task.title}`, `by ${session.name}`, "/admin/tasks");
      }
      audit(session, "task.update", "task", id, { status });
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
    const estimated = parseHours(body.estimatedHours, task.estimated_hours as number | null);
    const actual = parseHours(body.actualHours, task.actual_hours as number | null);

    recordHistory(id, session, "status", task.status, status);
    recordHistory(id, session, "priority", task.priority, priority);
    recordHistory(id, session, "assignee", task.assignee_id, assigneeId);

    db.prepare(
      `UPDATE tasks SET title = ?, details = ?, status = ?, priority = ?,
       assignee_id = ?, due_date = ?, estimated_hours = ?, actual_hours = ?,
       updated_at = ? WHERE id = ?`
    ).run(title, details, status, priority, assigneeId, dueDate, estimated, actual, nowIso(), id);

    if (assigneeId && assigneeId !== task.assignee_id) {
      notify(assigneeId, "task", `New task assigned: ${title}`, "", "/dev");
    }
    audit(session, "task.update", "task", id, { status, priority });
    return ok({ id });
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    getDb()
      .prepare("UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), id);
    audit(session, "task.delete", "task", id);
    return ok({ id });
  });
}
