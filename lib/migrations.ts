// Idempotent schema upgrades for existing databases. Fresh databases are
// created with the final schema in db.ts; these steps only patch old files.

import type Database from "better-sqlite3";

function hasColumn(db: Database.Database, table: string, column: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return cols.some((c) => c.name === column);
}

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  ddl: string
): void {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
}

function tableSql(db: Database.Database, table: string): string {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?")
    .get(table) as { sql: string } | undefined;
  return row?.sql ?? "";
}

/** v1 tasks used priorities normal/urgent and only 4 statuses — rebuild. */
function rebuildTasksIfLegacy(db: Database.Database): void {
  const sql = tableSql(db, "tasks");
  if (!sql || !sql.includes("'urgent'")) return;
  db.pragma("foreign_keys = OFF");
  db.exec(`
    CREATE TABLE tasks_v2 (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      assignee_id TEXT REFERENCES users(id),
      title TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo'
        CHECK (status IN ('backlog','todo','in_progress','review','testing','done','cancelled')),
      priority TEXT NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low','medium','high','critical')),
      estimated_hours REAL,
      actual_hours REAL,
      due_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    INSERT INTO tasks_v2 (id, project_id, assignee_id, title, details, status,
      priority, due_date, created_at, updated_at, deleted_at)
    SELECT id, project_id, assignee_id, title, details, status,
      CASE priority WHEN 'normal' THEN 'medium' WHEN 'urgent' THEN 'critical' ELSE priority END,
      due_date, created_at, updated_at, deleted_at
    FROM tasks;
    DROP TABLE tasks;
    ALTER TABLE tasks_v2 RENAME TO tasks;
    CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks (project_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks (assignee_id);
  `);
  db.pragma("foreign_keys = ON");
}

export function runMigrations(db: Database.Database): void {
  rebuildTasksIfLegacy(db);
  ensureColumn(db, "users", "email", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "projects", "team_id", "TEXT REFERENCES teams(id)");
  ensureColumn(db, "projects", "auto_commit_interval", "INTEGER NOT NULL DEFAULT 45");
  ensureColumn(db, "work_sessions", "paused_at", "TEXT");
  ensureColumn(db, "work_sessions", "paused_ms", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "deploy_targets", "server_id", "TEXT REFERENCES servers(id)");
  ensureColumn(db, "deploy_targets", "schedule", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "deploy_targets", "last_scheduled_at", "TEXT");
  ensureColumn(db, "tasks", "estimated_hours", "REAL");
  ensureColumn(db, "tasks", "actual_hours", "REAL");
}
