import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { canAccessProject } from "@/lib/queries";
import { reqString } from "@/lib/validate";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { startWatcher } from "@/lib/watcher";

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const db = getDb();

    if (req.nextUrl.searchParams.get("current") === "1") {
      const current = db
        .prepare(
          `SELECT ws.*, p.name AS projectName
           FROM work_sessions ws JOIN projects p ON p.id = ws.project_id
           WHERE ws.user_id = ? AND ws.ended_at IS NULL
           ORDER BY ws.started_at DESC LIMIT 1`
        )
        .get(session.uid);
      return ok(current ?? null);
    }

    const history = db
      .prepare(
        `SELECT ws.*, p.name AS projectName
         FROM work_sessions ws JOIN projects p ON p.id = ws.project_id
         WHERE ws.user_id = ?
         ORDER BY ws.started_at DESC LIMIT 30`
      )
      .all(session.uid);
    return ok(history);
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const body = await req.json().catch(() => ({}));
    const projectId = reqString(body.projectId, "Project", 100);
    if (!canAccessProject(session, projectId)) throw forbidden();

    const db = getDb();
    const project = db
      .prepare("SELECT id, repo_path FROM projects WHERE id = ? AND deleted_at IS NULL")
      .get(projectId) as { id: string; repo_path: string } | undefined;
    if (!project) throw notFound("Project");

    const active = db
      .prepare("SELECT id FROM work_sessions WHERE user_id = ? AND ended_at IS NULL")
      .get(session.uid);
    if (active) throw badRequest("You already have an active session — stop it first");

    const id = uid();
    db.prepare(
      "INSERT INTO work_sessions (id, user_id, project_id, started_at) VALUES (?, ?, ?, ?)"
    ).run(id, session.uid, projectId, nowIso());

    let watching = false;
    let watchError: string | null = null;
    try {
      startWatcher(projectId, project.repo_path, id, session.uid);
      watching = true;
    } catch (e) {
      watchError = e instanceof Error ? e.message : String(e);
    }
    return ok({ id, watching, watchError }, 201);
  });
}
