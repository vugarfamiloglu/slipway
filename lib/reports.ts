// Aggregate queries powering analytics and CSV reports.

import { getDb } from "./db";
import type { AnalyticsData } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function sinceIso(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

export function activeHours(
  started: string,
  ended: string | null,
  pausedMs: number
): number {
  const end = ended ? new Date(ended).getTime() : Date.now();
  const total = end - new Date(started).getTime() - (pausedMs ?? 0);
  return Math.max(0, Math.round((total / 3_600_000) * 100) / 100);
}

export function productivityRows(days = 30): unknown[][] {
  const db = getDb();
  const devs = db
    .prepare("SELECT id, display_name FROM users WHERE role = 'developer' AND deleted_at IS NULL")
    .all() as { id: string; display_name: string }[];
  return devs.map((dev) => {
    const sessions = db
      .prepare(
        `SELECT started_at, ended_at, paused_ms FROM work_sessions
         WHERE user_id = ? AND started_at >= ?`
      )
      .all(dev.id, sinceIso(days)) as {
      started_at: string;
      ended_at: string | null;
      paused_ms: number;
    }[];
    const activeH = sessions.reduce(
      (sum, s) => sum + activeHours(s.started_at, s.ended_at, s.paused_ms),
      0
    );
    const tasksDone = db
      .prepare(
        `SELECT COUNT(*) AS c FROM tasks
         WHERE assignee_id = ? AND status = 'done' AND updated_at >= ? AND deleted_at IS NULL`
      )
      .get(dev.id, sinceIso(days)) as { c: number };
    const deploys = db
      .prepare("SELECT COUNT(*) AS c FROM deployments WHERE user_id = ? AND started_at >= ?")
      .get(dev.id, sinceIso(days)) as { c: number };
    const events = db
      .prepare("SELECT COUNT(*) AS c FROM file_events WHERE user_id = ? AND at >= ?")
      .get(dev.id, sinceIso(days)) as { c: number };
    return [
      dev.display_name,
      sessions.length,
      Math.round(activeH * 10) / 10,
      tasksDone.c,
      deploys.c,
      events.c,
    ];
  });
}

export function projectProgressRows(): unknown[][] {
  const db = getDb();
  const projects = db
    .prepare("SELECT id, name, status, progress FROM projects WHERE deleted_at IS NULL")
    .all() as { id: string; name: string; status: string; progress: number }[];
  return projects.map((project) => {
    const tasks = db
      .prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done
         FROM tasks WHERE project_id = ? AND status != 'cancelled' AND deleted_at IS NULL`
      )
      .get(project.id) as { total: number; done: number | null };
    const milestones = db
      .prepare(
        "SELECT COUNT(*) AS total, SUM(done) AS done FROM milestones WHERE project_id = ?"
      )
      .get(project.id) as { total: number; done: number | null };
    const lastDeploy = db
      .prepare(
        `SELECT started_at FROM deployments WHERE project_id = ? AND status = 'success'
         ORDER BY started_at DESC LIMIT 1`
      )
      .get(project.id) as { started_at: string } | undefined;
    const progress =
      tasks.total > 0
        ? Math.round(((tasks.done ?? 0) / tasks.total) * 100)
        : project.progress;
    return [
      project.name,
      project.status,
      `${progress}%`,
      `${tasks.done ?? 0}/${tasks.total}`,
      `${milestones.done ?? 0}/${milestones.total}`,
      lastDeploy?.started_at ?? "",
    ];
  });
}

export function deploymentRows(days = 30): unknown[][] {
  const rows = getDb()
    .prepare(
      `SELECT p.name, t.name AS target, d.kind, d.status, d.message, d.started_at,
              u.display_name AS by_user
       FROM deployments d
       JOIN projects p ON p.id = d.project_id
       JOIN deploy_targets t ON t.id = d.target_id
       LEFT JOIN users u ON u.id = d.user_id
       WHERE d.started_at >= ?
       ORDER BY d.started_at DESC LIMIT 500`
    )
    .all(sinceIso(days)) as Record<string, unknown>[];
  return rows.map((r) => [r.name, r.target, r.kind, r.status, r.message, r.by_user, r.started_at]);
}

export function mySessionRows(userId: string, days = 30): unknown[][] {
  const rows = getDb()
    .prepare(
      `SELECT ws.started_at, ws.ended_at, ws.paused_ms, ws.summary, p.name
       FROM work_sessions ws JOIN projects p ON p.id = ws.project_id
       WHERE ws.user_id = ? AND ws.started_at >= ?
       ORDER BY ws.started_at DESC`
    )
    .all(userId, sinceIso(days)) as {
    started_at: string;
    ended_at: string | null;
    paused_ms: number;
    summary: string;
    name: string;
  }[];
  return rows.map((s) => [
    s.name,
    s.started_at,
    s.ended_at ?? "(active)",
    activeHours(s.started_at, s.ended_at, s.paused_ms),
    s.summary,
  ]);
}

export function investorProgressRows(investorId: string): unknown[][] {
  const db = getDb();
  const projects = db
    .prepare(
      "SELECT id, name, status, progress FROM projects WHERE investor_id = ? AND deleted_at IS NULL"
    )
    .all(investorId) as { id: string; name: string; status: string; progress: number }[];
  return projects.map((project) => {
    const tasks = db
      .prepare(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) AS done
         FROM tasks WHERE project_id = ? AND status != 'cancelled' AND deleted_at IS NULL`
      )
      .get(project.id) as { total: number; done: number | null };
    const progress =
      tasks.total > 0
        ? Math.round(((tasks.done ?? 0) / tasks.total) * 100)
        : project.progress;
    return [project.name, project.status, `${progress}%`, `${tasks.done ?? 0}/${tasks.total}`];
  });
}

export function buildAnalytics(days = 30): AnalyticsData {
  const db = getDb();
  const since = sinceIso(days);

  const perProject = db
    .prepare(
      `SELECT p.name, COUNT(*) AS total,
              SUM(CASE WHEN d.status = 'success' THEN 1 ELSE 0 END) AS success
       FROM deployments d JOIN projects p ON p.id = d.project_id
       WHERE d.started_at >= ?
       GROUP BY p.id ORDER BY total DESC LIMIT 10`
    )
    .all(since) as { name: string; total: number; success: number }[];

  const totals = perProject.reduce(
    (acc, p) => ({ total: acc.total + p.total, success: acc.success + p.success }),
    { total: 0, success: 0 }
  );

  const doneTasks = db
    .prepare(
      `SELECT created_at, updated_at FROM tasks
       WHERE status = 'done' AND updated_at >= ? AND deleted_at IS NULL`
    )
    .all(since) as { created_at: string; updated_at: string }[];
  const avgDays =
    doneTasks.length > 0
      ? Math.round(
          (doneTasks.reduce(
            (sum, t) =>
              sum + (new Date(t.updated_at).getTime() - new Date(t.created_at).getTime()),
            0
          ) /
            doneTasks.length /
            DAY_MS) *
            10
        ) / 10
      : null;

  const hoursPerDev = productivityRows(days).map((row) => ({
    name: String(row[0]),
    totalH: Number(row[2]),
    activeH: Number(row[2]),
  }));

  const projects = db
    .prepare("SELECT status FROM projects WHERE deleted_at IS NULL")
    .all() as { status: string }[];
  const completionRate =
    projects.length > 0
      ? Math.round((projects.filter((p) => p.status === "done").length / projects.length) * 100)
      : 0;

  const tasksByStatus = db
    .prepare(
      "SELECT status, COUNT(*) AS count FROM tasks WHERE deleted_at IS NULL GROUP BY status"
    )
    .all() as { status: string; count: number }[];

  return {
    deploysPerProject: perProject,
    successRate: totals.total > 0 ? Math.round((totals.success / totals.total) * 100) : 0,
    avgTaskCompletionDays: avgDays,
    hoursPerDev,
    projectCompletionRate: completionRate,
    tasksByStatus,
  };
}
