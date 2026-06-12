import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { encryptJson } from "@/lib/vault";
import { oneOf, optBool, optInt, optString, reqString } from "@/lib/validate";
import { badRequest } from "@/lib/errors";
import { audit } from "@/lib/audit";

const KINDS = ["shared", "vps", "vds", "dedicated"] as const;

export async function GET(): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin", "developer"]);
    const db = getDb();
    const servers = db
      .prepare(
        `SELECT s.id, s.name, s.kind, s.host, s.port, s.group_id, s.monitor, s.online,
                s.created_at, g.name AS groupName
         FROM servers s LEFT JOIN server_groups g ON g.id = s.group_id
         WHERE s.deleted_at IS NULL ORDER BY s.created_at`
      )
      .all() as { id: string }[];
    const withMetrics = servers.map((server) => ({
      ...server,
      lastMetric:
        db
          .prepare(
            "SELECT * FROM server_metrics WHERE server_id = ? ORDER BY at DESC LIMIT 1"
          )
          .get(server.id) ?? null,
    }));
    const groups = db
      .prepare("SELECT id, name FROM server_groups ORDER BY name")
      .all();
    return ok({ servers: withMetrics, groups });
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const body = await req.json().catch(() => ({}));

    if (body.group === true) {
      const name = reqString(body.name, "Group name", 100);
      const id = uid();
      getDb()
        .prepare("INSERT INTO server_groups (id, name, created_at) VALUES (?, ?, ?)")
        .run(id, name, nowIso());
      return ok({ id }, 201);
    }

    const name = reqString(body.name, "Server name", 200);
    const kind = oneOf(body.kind ?? "vps", "Kind", KINDS);
    const host = reqString(body.host, "Host", 300);
    const port = optInt(body.port, "Port", 1, 65535, 22);
    const username = reqString(body.username, "SSH username", 200);
    const password = optString(body.password, "", 500);
    const privateKey = optString(body.privateKey, "", 10000);
    if (!password && !privateKey) {
      throw badRequest("Provide a password or a private key");
    }
    const groupId = optString(body.groupId, "", 100) || null;
    const monitor = optBool(body.monitor, false);

    const at = nowIso();
    const id = uid();
    getDb()
      .prepare(
        `INSERT INTO servers (id, name, kind, host, port, auth_enc, group_id, monitor, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        name,
        kind,
        host,
        port,
        encryptJson({ username, password, privateKey }),
        groupId,
        monitor ? 1 : 0,
        at,
        at
      );
    audit(session, "server.create", "server", id, `${name} (${host})`);
    return ok({ id }, 201);
  });
}
