// Background deployment runner. Deployments are DB rows; the runner streams
// log lines into the row so the UI can poll progress.

import { getDb, nowIso, uid } from "../db";
import { decryptJson } from "../vault";
import { serverAuth } from "../ssh-utils";
import { notify, notifyAdmins } from "../notify";
import { deployGit, type GitConfig } from "./git";
import { deployFtp, type FtpConfig } from "./ftp";
import { deploySsh, rollbackRemote, type SshConfig } from "./ssh";

export const ROLLBACK_MESSAGE = "[rollback] restore previous snapshot";

interface TargetRecord {
  id: string;
  project_id: string;
  kind: "git" | "ftp" | "ssh";
  name: string;
  config_enc: string;
  server_id: string | null;
}

function resolveSshConfig(target: TargetRecord): SshConfig {
  const config = decryptJson<SshConfig>(target.config_enc);
  if (!target.server_id) return config;
  const auth = serverAuth(target.server_id);
  return { ...config, ...auth };
}

interface ProjectRecord {
  id: string;
  name: string;
  repo_path: string;
}

const globals = globalThis as unknown as { __slipwayRunning?: Set<string> };
const running = (globals.__slipwayRunning ??= new Set<string>());

export function createDeployment(
  targetId: string,
  userId: string | null,
  message: string
): string {
  const db = getDb();
  const target = db
    .prepare("SELECT * FROM deploy_targets WHERE id = ? AND deleted_at IS NULL")
    .get(targetId) as TargetRecord | undefined;
  if (!target) throw new Error("Deploy target not found");

  const id = uid();
  db.prepare(
    `INSERT INTO deployments (id, project_id, target_id, user_id, kind, message, started_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, target.project_id, target.id, userId, target.kind, message, nowIso());
  return id;
}

export function startDeployment(deploymentId: string): void {
  if (running.has(deploymentId)) return;
  running.add(deploymentId);
  setImmediate(() => {
    runDeployment(deploymentId)
      .catch((e) => console.error("[slipway:deploy]", e))
      .finally(() => running.delete(deploymentId));
  });
}

function appendLog(deploymentId: string, line: string): void {
  const stamped = `[${new Date().toLocaleTimeString("en-GB")}] ${line}\n`;
  getDb()
    .prepare("UPDATE deployments SET log = log || ? WHERE id = ?")
    .run(stamped, deploymentId);
}

function setStatus(deploymentId: string, status: string, finished: boolean): void {
  getDb()
    .prepare(
      `UPDATE deployments SET status = ?, finished_at = ${finished ? "?" : "NULL"} WHERE id = ?`
    )
    .run(...(finished ? [status, nowIso(), deploymentId] : [status, deploymentId]));
}

async function runDeployment(deploymentId: string): Promise<void> {
  const db = getDb();
  const dep = db
    .prepare("SELECT * FROM deployments WHERE id = ?")
    .get(deploymentId) as
    | { id: string; target_id: string; project_id: string; message: string }
    | undefined;
  if (!dep) return;

  const target = db
    .prepare("SELECT * FROM deploy_targets WHERE id = ?")
    .get(dep.target_id) as TargetRecord | undefined;
  const project = db
    .prepare("SELECT id, name, repo_path FROM projects WHERE id = ?")
    .get(dep.project_id) as ProjectRecord | undefined;

  const log = (line: string) => appendLog(deploymentId, line);
  setStatus(deploymentId, "running", false);

  try {
    if (!target || !project) throw new Error("Target or project missing");
    if (!project.repo_path) throw new Error("Project has no local folder configured");
    log(`Launching "${target.name}" (${target.kind}) for project "${project.name}"`);

    if (target.kind === "git") {
      const config = decryptJson<GitConfig>(target.config_enc);
      const message = dep.message || `chore: sync from Slipway (${project.name})`;
      await deployGit(project.repo_path, config, message, log);
    } else if (target.kind === "ftp") {
      const config = decryptJson<FtpConfig>(target.config_enc);
      await deployFtp(project.repo_path, config, log);
    } else if (dep.message === ROLLBACK_MESSAGE) {
      await rollbackRemote(resolveSshConfig(target), log);
    } else {
      await deploySsh(project.repo_path, resolveSshConfig(target), log);
    }

    log("Deployment finished successfully.");
    setStatus(deploymentId, "success", true);
    afterFinish(deploymentId, true);
  } catch (e) {
    log(`ERROR: ${e instanceof Error ? e.message : String(e)}`);
    setStatus(deploymentId, "failed", true);
    afterFinish(deploymentId, false);
  }
}

function afterFinish(deploymentId: string, success: boolean): void {
  const dep = getDb()
    .prepare(
      `SELECT d.user_id, p.name AS project, t.name AS target
       FROM deployments d
       JOIN projects p ON p.id = d.project_id
       JOIN deploy_targets t ON t.id = d.target_id
       WHERE d.id = ?`
    )
    .get(deploymentId) as
    | { user_id: string | null; project: string; target: string }
    | undefined;
  if (!dep) return;
  const title = success
    ? `Launch succeeded: ${dep.project} → ${dep.target}`
    : `Launch FAILED: ${dep.project} → ${dep.target}`;
  if (dep.user_id) notify(dep.user_id, "deploy", title);
  if (!success) notifyAdmins("alert", title, "Open the deployment log for details");
}
