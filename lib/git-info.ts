import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { RepoInfo } from "./types";

function git(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      args,
      { cwd, windowsHide: true, timeout: 20_000 },
      (err, stdout, stderr) => {
        if (err) reject(new Error(stderr.trim() || err.message));
        else resolve(stdout.trim());
      }
    );
  });
}

export async function getRepoInfo(repoPath: string): Promise<RepoInfo> {
  const empty: RepoInfo = {
    isRepo: false,
    branch: "",
    dirtyCount: 0,
    remote: "",
    commits: [],
  };
  if (!repoPath || !fs.existsSync(path.join(repoPath, ".git"))) return empty;

  const [branch, status, remote, log] = await Promise.all([
    git(repoPath, ["rev-parse", "--abbrev-ref", "HEAD"]).catch(() => ""),
    git(repoPath, ["status", "--porcelain"]).catch(() => ""),
    git(repoPath, ["remote", "get-url", "origin"]).catch(() => ""),
    git(repoPath, ["log", "-10", "--pretty=format:%h|%s|%an|%cr"]).catch(() => ""),
  ]);

  const commits = log
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, subject, author, when] = line.split("|");
      return { hash, subject, author, when };
    });

  return {
    isRepo: true,
    branch,
    dirtyCount: status ? status.split("\n").filter(Boolean).length : 0,
    remote,
    commits,
  };
}
