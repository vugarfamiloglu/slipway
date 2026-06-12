// Shared read-model queries used by several API routes.

import { getDb } from "./db";
import type { ProjectRow, ProjectSummary } from "./types";
import type { SessionPayload } from "./session";

export function listProjectsFor(session: SessionPayload): ProjectSummary[] {
  const db = getDb();
  let rows: ProjectRow[];
  if (session.role === "admin") {
    rows = db
      .prepare("SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY created_at DESC")
      .all() as ProjectRow[];
  } else if (session.role === "developer") {
    rows = db
      .prepare(
        `SELECT p.* FROM projects p
         JOIN project_members m ON m.project_id = p.id
         WHERE m.user_id = ? AND p.deleted_at IS NULL
         ORDER BY p.created_at DESC`
      )
      .all(session.uid) as ProjectRow[];
  } else {
    rows = db
      .prepare(
        `SELECT * FROM projects
         WHERE investor_id = ? AND deleted_at IS NULL
         ORDER BY created_at DESC`
      )
      .all(session.uid) as ProjectRow[];
  }
  return rows.map(summarize);
}

export function getProjectSummary(projectId: string): ProjectSummary | null {
  const row = getDb()
    .prepare("SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL")
    .get(projectId) as ProjectRow | undefined;
  return row ? summarize(row) : null;
}

function summarize(project: ProjectRow): ProjectSummary {
  const db = getDb();
  const members = db
    .prepare(
      `SELECT u.id, u.display_name FROM project_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.project_id = ? AND u.deleted_at IS NULL`
    )
    .all(project.id) as { id: string; display_name: string }[];
  const tasks = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done
       FROM tasks WHERE project_id = ? AND status != 'cancelled' AND deleted_at IS NULL`
    )
    .get(project.id) as { total: number; done: number | null };
  const milestones = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN done = 1 THEN 1 ELSE 0 END) AS done
       FROM milestones WHERE project_id = ?`
    )
    .get(project.id) as { total: number; done: number | null };
  const lastDeploy = db
    .prepare(
      `SELECT started_at FROM deployments
       WHERE project_id = ? AND status = 'success'
       ORDER BY started_at DESC LIMIT 1`
    )
    .get(project.id) as { started_at: string } | undefined;
  const investor = project.investor_id
    ? (db
        .prepare("SELECT display_name FROM users WHERE id = ?")
        .get(project.investor_id) as { display_name: string } | undefined)
    : undefined;

  const taskDone = tasks.done ?? 0;
  const computedProgress =
    tasks.total > 0 ? Math.round((taskDone / tasks.total) * 100) : project.progress;

  return {
    ...project,
    computedProgress,
    members,
    taskCounts: { total: tasks.total, done: taskDone },
    milestoneCounts: { total: milestones.total, done: milestones.done ?? 0 },
    lastDeploymentAt: lastDeploy?.started_at ?? null,
    investorName: investor?.display_name ?? null,
  };
}

export function isProjectMember(projectId: string, userId: string): boolean {
  const row = getDb()
    .prepare("SELECT id FROM project_members WHERE project_id = ? AND user_id = ?")
    .get(projectId, userId);
  return Boolean(row);
}

export function canAccessProject(
  session: SessionPayload,
  projectId: string
): boolean {
  if (session.role === "admin") return true;
  if (session.role === "developer") return isProjectMember(projectId, session.uid);
  const row = getDb()
    .prepare("SELECT id FROM projects WHERE id = ? AND investor_id = ?")
    .get(projectId, session.uid);
  return Boolean(row);
}
