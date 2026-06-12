import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const db = getDb();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const today = todayStart.toISOString();

    const activeProjects = db
      .prepare(
        "SELECT COUNT(*) AS c FROM projects WHERE status = 'active' AND deleted_at IS NULL"
      )
      .get() as { c: number };
    const openTasks = db
      .prepare(
        "SELECT COUNT(*) AS c FROM tasks WHERE status NOT IN ('done','cancelled') AND deleted_at IS NULL"
      )
      .get() as { c: number };
    const deploysToday = db
      .prepare("SELECT COUNT(*) AS c FROM deployments WHERE started_at >= ?")
      .get(today) as { c: number };
    const eventsToday = db
      .prepare("SELECT COUNT(*) AS c FROM file_events WHERE at >= ?")
      .get(today) as { c: number };

    const activeSessions = db
      .prepare(
        `SELECT ws.*, p.name AS projectName, u.display_name AS userName
         FROM work_sessions ws
         JOIN projects p ON p.id = ws.project_id
         JOIN users u ON u.id = ws.user_id
         WHERE ws.ended_at IS NULL
         ORDER BY ws.started_at ASC`
      )
      .all();

    const recentDeployments = db
      .prepare(
        `SELECT d.id, d.project_id, d.target_id, d.kind, d.status, d.message,
                d.started_at, d.finished_at, '' AS log,
                t.name AS targetName, p.name AS projectName, u.display_name AS userName
         FROM deployments d
         JOIN deploy_targets t ON t.id = d.target_id
         JOIN projects p ON p.id = d.project_id
         LEFT JOIN users u ON u.id = d.user_id
         ORDER BY d.started_at DESC LIMIT 10`
      )
      .all();

    const recentEvents = db
      .prepare(
        `SELECT fe.id, fe.project_id, fe.event, fe.path, fe.at,
                u.display_name AS userName, p.name AS projectName
         FROM file_events fe
         LEFT JOIN users u ON u.id = fe.user_id
         JOIN projects p ON p.id = fe.project_id
         ORDER BY fe.at DESC LIMIT 20`
      )
      .all();

    return ok({
      counts: {
        activeProjects: activeProjects.c,
        openTasks: openTasks.c,
        deploysToday: deploysToday.c,
        eventsToday: eventsToday.c,
      },
      activeSessions,
      recentDeployments,
      recentEvents,
    });
  });
}
