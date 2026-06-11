import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export interface GitConfig {
  branch?: string;
  remoteUrl?: string;
}

type LogFn = (line: string) => void;

function git(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      args,
      { cwd, windowsHide: true, timeout: 120_000 },
      (err, stdout, stderr) => {
        if (err) reject(new Error(stderr.trim() || err.message));
        else resolve(`${stdout}${stderr}`.trim());
      }
    );
  });
}

async function ensureRepo(repoPath: string, branch: string, log: LogFn): Promise<void> {
  if (fs.existsSync(path.join(repoPath, ".git"))) return;
  log(`No git repository found — running git init -b ${branch}`);
  await git(repoPath, ["init", "-b", branch]);
}

async function ensureRemote(repoPath: string, remoteUrl: string, log: LogFn): Promise<void> {
  const remotes = await git(repoPath, ["remote"]);
  if (remotes.split("\n").includes("origin")) {
    await git(repoPath, ["remote", "set-url", "origin", remoteUrl]);
  } else {
    await git(repoPath, ["remote", "add", "origin", remoteUrl]);
    log(`Added remote origin → ${remoteUrl}`);
  }
}

export async function deployGit(
  repoPath: string,
  config: GitConfig,
  message: string,
  log: LogFn
): Promise<void> {
  if (!fs.existsSync(repoPath)) {
    throw new Error(`Project folder does not exist: ${repoPath}`);
  }
  const branch = config.branch?.trim() || "main";
  await ensureRepo(repoPath, branch, log);
  if (config.remoteUrl?.trim()) {
    await ensureRemote(repoPath, config.remoteUrl.trim(), log);
  }

  const status = await git(repoPath, ["status", "--porcelain"]);
  if (status.trim()) {
    log(`Staging changes (${status.trim().split("\n").length} entries)`);
    await git(repoPath, ["add", "-A"]);
    const commitOut = await git(repoPath, ["commit", "-m", message]);
    log(commitOut);
  } else {
    log("Working tree clean — nothing new to commit.");
  }

  log(`Pushing to origin/${branch} ...`);
  const pushOut = await git(repoPath, ["push", "-u", "origin", branch]);
  log(pushOut || "Push complete.");
}
