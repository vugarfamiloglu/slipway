import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { encryptJson, decryptJson } from "@/lib/vault";
import { canAccessProject } from "@/lib/queries";
import { oneOf, reqString } from "@/lib/validate";
import { badRequest, forbidden } from "@/lib/errors";

const KINDS = ["git", "ftp", "ssh"] as const;
const SECRET_FIELDS = ["password", "privateKey"];

function maskConfig(config: Record<string, unknown>): Record<string, unknown> {
  const masked = { ...config };
  for (const field of SECRET_FIELDS) {
    if (typeof masked[field] === "string" && masked[field]) {
      masked[field] = "********";
    }
  }
  return masked;
}

function validateConfig(
  kind: string,
  config: Record<string, unknown>,
  hasServer: boolean
): void {
  if (kind === "ftp") {
    reqString(config.host, "FTP host", 300);
    reqString(config.user, "FTP user", 200);
    reqString(config.password, "FTP password", 500);
  }
  if (kind === "ssh" && !hasServer) {
    reqString(config.host, "SSH host", 300);
    reqString(config.username, "SSH username", 200);
    if (!config.password && !config.privateKey) {
      throw badRequest("SSH target needs a password, a key, or a registered server");
    }
  }
}

const SCHEDULES = new Set(["", "every:30", "every:60", "every:360", "daily:03:00"]);

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const projectId = req.nextUrl.searchParams.get("projectId") ?? "";
    if (!projectId) throw badRequest("projectId query parameter is required");
    if (!canAccessProject(session, projectId)) throw forbidden();

    const rows = getDb()
      .prepare(
        `SELECT t.id, t.project_id, t.kind, t.name, t.config_enc, t.created_at,
                t.schedule, t.server_id, s.name AS serverName
         FROM deploy_targets t LEFT JOIN servers s ON s.id = t.server_id
         WHERE t.project_id = ? AND t.deleted_at IS NULL
         ORDER BY t.created_at ASC`
      )
      .all(projectId) as {
      id: string;
      project_id: string;
      kind: string;
      name: string;
      config_enc: string;
      created_at: string;
      schedule: string;
      server_id: string | null;
      serverName: string | null;
    }[];

    const targets = rows.map((row) => ({
      id: row.id,
      project_id: row.project_id,
      kind: row.kind,
      name: row.name,
      created_at: row.created_at,
      schedule: row.schedule,
      serverName: row.serverName,
      config: maskConfig(decryptJson<Record<string, unknown>>(row.config_enc)),
    }));
    return ok(targets);
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const body = await req.json().catch(() => ({}));
    const projectId = reqString(body.projectId, "Project", 100);
    if (!canAccessProject(session, projectId)) throw forbidden();

    const kind = oneOf(body.kind, "Kind", KINDS);
    const name = reqString(body.name, "Target name", 200);
    const serverId =
      kind === "ssh" && typeof body.serverId === "string" && body.serverId
        ? body.serverId
        : null;
    const rawSchedule = typeof body.schedule === "string" ? body.schedule : "";
    const schedule = SCHEDULES.has(rawSchedule) ? rawSchedule : "";
    const config =
      body.config && typeof body.config === "object"
        ? (body.config as Record<string, unknown>)
        : {};
    validateConfig(kind, config, Boolean(serverId));

    const at = nowIso();
    const id = uid();
    getDb()
      .prepare(
        `INSERT INTO deploy_targets (id, project_id, kind, name, config_enc, server_id, schedule, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, projectId, kind, name, encryptJson(config), serverId, schedule, at, at);
    return ok({ id }, 201);
  });
}
