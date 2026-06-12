import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { oneOf, optString, reqString } from "@/lib/validate";
import { badRequest } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

const PRIORITIES = ["low", "medium", "high", "critical"] as const;

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const projectId = req.nextUrl.searchParams.get("projectId");

    const where: string[] = ["t.deleted_at IS NULL"];
    const params: string[] = [];
    if (session.role === "developer") {
      where.push("t.assignee_id = ?");
      params.push(session.uid);
    }
    if (projectId) {
      where.push("t.project_id = ?");
      params.push(projectId);
    }

    const tasks = getDb()
      .prepare(
        `SELECT t.*, p.name AS projectName, u.display_name AS assigneeName
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         LEFT JOIN users u ON u.id = t.assignee_id
         WHERE ${where.join(" AND ")}
         ORDER BY t.created_at DESC LIMIT 300`
      )
      .all(...params);
    return ok(tasks);
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const body = await req.json().catch(() => ({}));
    const projectId = reqString(body.projectId, "Project", 100);
    const title = reqString(body.title, "Title", 300);
    const details = optString(body.details, "", 5000);
    const priority = oneOf(body.priority ?? "medium", "Priority", PRIORITIES);
    const assigneeId = optString(body.assigneeId, "", 100) || null;
    const dueDate = optString(body.dueDate, "", 30) || null;
    const estimated = Number(body.estimatedHours);
    const estimatedHours =
      Number.isFinite(estimated) && estimated > 0 ? estimated : null;

    const db = getDb();
    const project = db
      .prepare("SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(projectId);
    if (!project) throw badRequest("Project not found");

    const at = nowIso();
    const id = uid();
    db.prepare(
      `INSERT INTO tasks (id, project_id, assignee_id, title, details, priority,
        estimated_hours, due_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, projectId, assigneeId, title, details, priority, estimatedHours, dueDate, at, at);
    if (assigneeId) {
      notify(assigneeId, "task", `New task assigned: ${title}`, "", "/dev");
    }
    audit(session, "task.create", "task", id, title);
    return ok({ id }, 201);
  });
}
