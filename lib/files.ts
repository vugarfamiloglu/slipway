// Project tree walking with shared ignore rules.
// Used by FTP/SSH uploads and the file watcher.

import fs from "node:fs";
import path from "node:path";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".nuxt",
  ".svelte-kit",
  "dist",
  "out",
  "data",
  ".turbo",
  ".cache",
  "__pycache__",
  ".venv",
  "venv",
  "vendor",
  ".idea",
  ".vs",
]);

const IGNORED_FILES = new Set([".DS_Store", "Thumbs.db", ".env.local"]);

export function isIgnoredSegment(segment: string): boolean {
  return IGNORED_DIRS.has(segment) || IGNORED_FILES.has(segment);
}

export function isIgnoredPath(fullPath: string): boolean {
  return fullPath.split(/[\\/]/).some(isIgnoredSegment);
}

/** Yields project-relative file paths using forward slashes. */
export function listProjectFiles(root: string): string[] {
  const results: string[] = [];
  walk(root, "", results);
  return results;
}

function walk(root: string, rel: string, results: string[]): void {
  const dir = rel ? path.join(root, rel) : root;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (isIgnoredSegment(entry.name)) continue;
    const childRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walk(root, childRel, results);
    else if (entry.isFile()) results.push(childRel);
  }
}

export function posixJoin(...parts: string[]): string {
  return parts
    .filter((p) => p.length > 0)
    .join("/")
    .replace(/\/+/g, "/");
}

export function posixDirname(p: string): string {
  const idx = p.lastIndexOf("/");
  return idx <= 0 ? "/" : p.slice(0, idx);
}
