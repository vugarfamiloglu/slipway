// Editor-agnostic file watcher. While a work session is active, chokidar
// watches the project folder and records add/change/unlink events. If the
// project has auto-commit enabled and a git target, changes are debounced
// into an automatic commit + push.

import chokidar, { type FSWatcher } from "chokidar";
import fs from "node:fs";
import path from "node:path";
import { getDb, nowIso, uid } from "./db";
import { isIgnoredPath } from "./files";
import { createDeployment, startDeployment } from "./deploy/runner";

interface WatchContext {
  watcher: FSWatcher;
  sessionId: string;
  userId: string;
}

const DEFAULT_AUTO_COMMIT_SECONDS = 45;

const globals = globalThis as unknown as {
  __slipwayWatchers?: Map<string, WatchContext>;
  __slipwayAutoTimers?: Map<string, NodeJS.Timeout>;
};
const watchers = (globals.__slipwayWatchers ??= new Map());
const autoTimers = (globals.__slipwayAutoTimers ??= new Map());

export function startWatcher(
  projectId: string,
  repoPath: string,
  sessionId: string,
  userId: string
): void {
  if (watchers.has(projectId)) return;
  if (!repoPath || !fs.existsSync(repoPath)) {
    throw new Error(`Project folder not found: ${repoPath || "(not set)"}`);
  }
  const watcher = chokidar.watch(repoPath, {
    ignoreInitial: true,
    ignored: (p: string) => isIgnoredPath(p),
    awaitWriteFinish: { stabilityThreshold: 800, pollInterval: 200 },
  });
  watcher.on("all", (event, fullPath) => {
    if (event !== "add" && event !== "change" && event !== "unlink") return;
    recordEvent(projectId, sessionId, userId, event, repoPath, fullPath);
    scheduleAutoCommit(projectId, userId);
  });
  watchers.set(projectId, { watcher, sessionId, userId });
}

export async function stopWatcher(projectId: string): Promise<void> {
  const ctx = watchers.get(projectId);
  if (!ctx) return;
  watchers.delete(projectId);
  const timer = autoTimers.get(projectId);
  if (timer) {
    clearTimeout(timer);
    autoTimers.delete(projectId);
  }
  await ctx.watcher.close().catch(() => undefined);
}

function recordEvent(
  projectId: string,
  sessionId: string,
  userId: string,
  event: "add" | "change" | "unlink",
  repoPath: string,
  fullPath: string
): void {
  const rel = path.relative(repoPath, fullPath).split(path.sep).join("/");
  if (!rel || rel.startsWith("..")) return;
  getDb()
    .prepare(
      `INSERT INTO file_events (id, project_id, session_id, user_id, event, path, at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(uid(), projectId, sessionId, userId, event, rel, nowIso());
}

function scheduleAutoCommit(projectId: string, userId: string): void {
  const db = getDb();
  const project = db
    .prepare("SELECT auto_commit, auto_commit_interval FROM projects WHERE id = ?")
    .get(projectId) as
    | { auto_commit: number; auto_commit_interval: number }
    | undefined;
  if (!project?.auto_commit) return;

  const seconds = project.auto_commit_interval || DEFAULT_AUTO_COMMIT_SECONDS;
  const existing = autoTimers.get(projectId);
  if (existing) clearTimeout(existing);
  autoTimers.set(
    projectId,
    setTimeout(() => fireAutoCommit(projectId, userId), seconds * 1000)
  );
}

function fireAutoCommit(projectId: string, userId: string): void {
  autoTimers.delete(projectId);
  const db = getDb();
  const target = db
    .prepare(
      `SELECT id FROM deploy_targets
       WHERE project_id = ? AND kind = 'git' AND deleted_at IS NULL
       ORDER BY created_at ASC LIMIT 1`
    )
    .get(projectId) as { id: string } | undefined;
  if (!target) return;
  try {
    const id = createDeployment(target.id, userId, "chore: auto-sync from Slipway watch");
    startDeployment(id);
  } catch (e) {
    console.error("[slipway:auto-commit]", e);
  }
}

/** Re-attach watchers for sessions that were active before a server restart. */
export function resumeWatchers(): void {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ws.id AS session_id, ws.user_id, ws.project_id, p.repo_path
       FROM work_sessions ws JOIN projects p ON p.id = ws.project_id
       WHERE ws.ended_at IS NULL`
    )
    .all() as {
    session_id: string;
    user_id: string;
    project_id: string;
    repo_path: string;
  }[];
  for (const row of rows) {
    try {
      startWatcher(row.project_id, row.repo_path, row.session_id, row.user_id);
    } catch (e) {
      console.error("[slipway:watch-resume]", e);
    }
  }
}

export function isWatching(projectId: string): boolean {
  return watchers.has(projectId);
}
