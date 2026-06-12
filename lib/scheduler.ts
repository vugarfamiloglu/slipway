// In-process scheduler: fires scheduled deployments and polls server health.
// Schedule formats on deploy_targets.schedule: "" | "every:30m" | "daily:HH:MM"

import { getDb, nowIso } from "./db";
import { createDeployment, startDeployment } from "./deploy/runner";
import { collectServerMetrics } from "./metrics";

const TICK_MS = 60_000;
const METRIC_EVERY_TICKS = 5;

const globals = globalThis as unknown as {
  __slipwayScheduler?: NodeJS.Timeout;
  __slipwayTick?: number;
};

export function startScheduler(): void {
  if (globals.__slipwayScheduler) return;
  globals.__slipwayTick = 0;
  globals.__slipwayScheduler = setInterval(() => {
    globals.__slipwayTick = (globals.__slipwayTick ?? 0) + 1;
    try {
      runDueDeployments();
      if ((globals.__slipwayTick ?? 0) % METRIC_EVERY_TICKS === 0) pollServers();
    } catch (e) {
      console.error("[slipway:scheduler]", e);
    }
  }, TICK_MS);
}

function isDue(schedule: string, lastRun: string | null, now: Date): boolean {
  if (schedule.startsWith("every:")) {
    const minutes = parseInt(schedule.slice(6), 10);
    if (!minutes || minutes < 5) return false;
    if (!lastRun) return true;
    return now.getTime() - new Date(lastRun).getTime() >= minutes * 60_000;
  }
  if (schedule.startsWith("daily:")) {
    const [hh, mm] = schedule.slice(6).split(":").map(Number);
    if (Number.isNaN(hh)) return false;
    const target = new Date(now);
    target.setHours(hh, mm || 0, 0, 0);
    if (now < target) return false;
    return !lastRun || new Date(lastRun) < target;
  }
  return false;
}

function runDueDeployments(): void {
  const db = getDb();
  const targets = db
    .prepare(
      `SELECT id, schedule, last_scheduled_at FROM deploy_targets
       WHERE schedule != '' AND deleted_at IS NULL`
    )
    .all() as { id: string; schedule: string; last_scheduled_at: string | null }[];
  const now = new Date();
  for (const target of targets) {
    if (!isDue(target.schedule, target.last_scheduled_at, now)) continue;
    db.prepare("UPDATE deploy_targets SET last_scheduled_at = ? WHERE id = ?")
      .run(nowIso(), target.id);
    try {
      const id = createDeployment(target.id, null, "chore: scheduled deploy");
      startDeployment(id);
    } catch (e) {
      console.error("[slipway:scheduled-deploy]", e);
    }
  }
}

function pollServers(): void {
  const servers = getDb()
    .prepare("SELECT id FROM servers WHERE monitor = 1 AND deleted_at IS NULL")
    .all() as { id: string }[];
  for (const server of servers) {
    collectServerMetrics(server.id).catch((e) =>
      console.error("[slipway:metrics]", e)
    );
  }
}
