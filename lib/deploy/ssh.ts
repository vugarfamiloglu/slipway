import SftpClient from "ssh2-sftp-client";
import fs from "node:fs";
import path from "node:path";
import { listProjectFiles, posixDirname, posixJoin } from "../files";
import { execSsh, type SshAuth } from "../ssh-utils";

export interface SshConfig {
  host: string;
  port?: number;
  username: string;
  password?: string;
  privateKey?: string;
  remoteDir?: string;
  postCommand?: string;
  method?: "upload" | "git-pull" | "docker";
  branch?: string;
  snapshot?: boolean;
}

type LogFn = (line: string) => void;

function toAuth(config: SshConfig): SshAuth {
  return {
    host: config.host,
    port: config.port ?? 22,
    username: config.username,
    password: config.password,
    privateKey: config.privateKey,
  };
}

function connectOptions(config: SshConfig) {
  return {
    host: config.host,
    port: config.port ?? 22,
    username: config.username,
    password: config.password || undefined,
    privateKey: config.privateKey || undefined,
    readyTimeout: 30_000,
  };
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

async function runRemote(config: SshConfig, command: string, log: LogFn): Promise<void> {
  const { code } = await execSsh(toAuth(config), command, log);
  if (code !== 0) throw new Error(`Remote command exited with code ${code}`);
}

export async function deploySsh(
  root: string,
  config: SshConfig,
  log: LogFn
): Promise<void> {
  const method = config.method ?? "upload";
  if (method === "git-pull") return deployGitPull(config, log);
  if (method === "docker") return deployDockerCompose(config, log);
  return deployUpload(root, config, log);
}

async function deployGitPull(config: SshConfig, log: LogFn): Promise<void> {
  const dir = shellQuote(config.remoteDir?.trim() || ".");
  const branch = config.branch?.trim() || "main";
  log(`git pull on ${config.host}:${config.remoteDir} (${branch})`);
  await runRemote(
    config,
    `cd ${dir} && git fetch --all --prune && git checkout ${shellQuote(branch)} && git pull`,
    log
  );
  if (config.postCommand?.trim()) {
    log(`Running post-deploy command: ${config.postCommand}`);
    await runRemote(config, `cd ${dir} && ${config.postCommand.trim()}`, log);
  }
  log("git-pull deploy complete.");
}

async function deployDockerCompose(config: SshConfig, log: LogFn): Promise<void> {
  const dir = shellQuote(config.remoteDir?.trim() || ".");
  log(`docker compose up on ${config.host}:${config.remoteDir}`);
  await runRemote(config, `cd ${dir} && docker compose up -d --build 2>&1`, log);
  if (config.postCommand?.trim()) {
    await runRemote(config, `cd ${dir} && ${config.postCommand.trim()}`, log);
  }
  log("docker deploy complete.");
}

/** Keeps one server-side snapshot the deployment can be rolled back to. */
export async function snapshotRemote(config: SshConfig, log: LogFn): Promise<void> {
  const dir = config.remoteDir?.trim();
  if (!dir) return;
  const target = shellQuote(dir);
  const backup = shellQuote(`${dir}.slipway-prev`);
  log("Snapshotting current remote state for rollback ...");
  await runRemote(
    config,
    `if [ -d ${target} ]; then rm -rf ${backup} && cp -a ${target} ${backup}; fi`,
    log
  );
}

export async function rollbackRemote(config: SshConfig, log: LogFn): Promise<void> {
  const dir = config.remoteDir?.trim();
  if (!dir) throw new Error("Target has no remote directory to roll back");
  const target = shellQuote(dir);
  const backup = shellQuote(`${dir}.slipway-prev`);
  const trash = shellQuote(`${dir}.slipway-rolled`);
  log("Restoring previous snapshot ...");
  await runRemote(
    config,
    `if [ ! -d ${backup} ]; then echo 'No snapshot found' >&2; exit 9; fi; ` +
      `rm -rf ${trash}; if [ -d ${target} ]; then mv ${target} ${trash}; fi; ` +
      `mv ${backup} ${target}`,
    log
  );
  if (config.postCommand?.trim()) {
    log(`Running post-deploy command: ${config.postCommand}`);
    await runRemote(config, `cd ${target} && ${config.postCommand.trim()}`, log);
  }
  log("Rollback complete.");
}

async function deployUpload(
  root: string,
  config: SshConfig,
  log: LogFn
): Promise<void> {
  if (!fs.existsSync(root)) {
    throw new Error(`Project folder does not exist: ${root}`);
  }
  if (config.snapshot) await snapshotRemote(config, log);
  const sftp = new SftpClient();
  try {
    log(`Connecting to ssh://${config.host}:${config.port ?? 22} ...`);
    await sftp.connect(connectOptions(config));
    const home = await sftp.cwd();
    const remoteDir = config.remoteDir?.trim() || "";
    const base = remoteDir.startsWith("/")
      ? remoteDir
      : posixJoin(home, remoteDir);
    log(`Connected. Uploading into ${base}`);

    const files = listProjectFiles(root);
    const knownDirs = new Set<string>();
    let uploaded = 0;
    for (const rel of files) {
      const remotePath = posixJoin(base, rel);
      const dir = posixDirname(remotePath);
      if (!knownDirs.has(dir)) {
        const exists = await sftp.exists(dir);
        if (!exists) await sftp.mkdir(dir, true);
        knownDirs.add(dir);
      }
      await sftp.fastPut(path.join(root, ...rel.split("/")), remotePath);
      uploaded += 1;
      if (uploaded % 25 === 0) log(`Uploaded ${uploaded}/${files.length} files ...`);
    }
    log(`Done. ${uploaded} files uploaded.`);
  } finally {
    await sftp.end().catch(() => undefined);
  }

  if (config.postCommand?.trim()) {
    log(`Running post-deploy command: ${config.postCommand}`);
    await runRemote(config, config.postCommand.trim(), log);
  }
}
