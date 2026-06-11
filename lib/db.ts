import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "slipway.db");

const globals = globalThis as unknown as { __slipwayDb?: Database.Database };

export function getDb(): Database.Database {
  if (globals.__slipwayDb) return globals.__slipwayDb;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  bootstrap(db);
  globals.__slipwayDb = db;
  return db;
}

export function uid(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

function bootstrap(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin','developer','investor')),
      passcode_hash TEXT NOT NULL,
      editor TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'planning'
        CHECK (status IN ('planning','active','paused','done')),
      progress INTEGER NOT NULL DEFAULT 0,
      repo_path TEXT NOT NULL DEFAULT '',
      investor_id TEXT REFERENCES users(id),
      auto_commit INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS project_members (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL,
      UNIQUE (project_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      assignee_id TEXT REFERENCES users(id),
      title TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo'
        CHECK (status IN ('todo','in_progress','review','done')),
      priority TEXT NOT NULL DEFAULT 'normal'
        CHECK (priority IN ('low','normal','high','urgent')),
      due_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS work_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      project_id TEXT NOT NULL REFERENCES projects(id),
      started_at TEXT NOT NULL,
      ended_at TEXT,
      summary TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS file_events (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      session_id TEXT REFERENCES work_sessions(id),
      user_id TEXT REFERENCES users(id),
      event TEXT NOT NULL CHECK (event IN ('add','change','unlink')),
      path TEXT NOT NULL,
      at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deploy_targets (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      kind TEXT NOT NULL CHECK (kind IN ('git','ftp','ssh')),
      name TEXT NOT NULL,
      config_enc TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS deployments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      target_id TEXT NOT NULL REFERENCES deploy_targets(id),
      user_id TEXT REFERENCES users(id),
      kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','running','success','failed')),
      message TEXT NOT NULL DEFAULT '',
      log TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL,
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      due_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_file_events_project_at
      ON file_events (project_id, at DESC);
    CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks (project_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks (assignee_id);
    CREATE INDEX IF NOT EXISTS idx_deployments_project_at
      ON deployments (project_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON work_sessions (user_id, ended_at);
  `);
  seedUsers(db);
  pruneOldFileEvents(db);
}

function seedUsers(db: Database.Database): void {
  const count = db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number };
  if (count.c > 0) return;
  const passcode = process.env.SLIPWAY_ADMIN_PASSCODE || "slipway";
  const hash = bcrypt.hashSync(passcode, 10);
  if (!bcrypt.compareSync(passcode, hash)) {
    throw new Error("Seed passcode hash verification failed");
  }
  const at = nowIso();
  const insert = db.prepare(
    `INSERT INTO users (id, username, display_name, role, passcode_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insert.run(uid(), "admin", "Harbor Master", "admin", hash, at, at);
  insert.run(uid(), "dev", "Deck Developer", "developer", hash, at, at);
  insert.run(uid(), "investor", "Fleet Investor", "investor", hash, at, at);
}

const EVENT_RETENTION_DAYS = 30;

function pruneOldFileEvents(db: Database.Database): void {
  const cutoff = new Date(
    Date.now() - EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  db.prepare("DELETE FROM file_events WHERE at < ?").run(cutoff);
}
