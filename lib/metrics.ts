// Server health collection over SSH: CPU, RAM, disk, uptime.

import { getDb, nowIso, uid } from "./db";
import { execSsh, serverAuth } from "./ssh-utils";
import { notifyAdmins } from "./notify";

const METRIC_RETENTION_DAYS = 7;

const PROBE =
  `top -bn1 2>/dev/null | grep '%Cpu' | head -1; ` +
  `free -m 2>/dev/null | grep Mem; ` +
  `df -P / 2>/dev/null | tail -1; ` +
  `uptime -p 2>/dev/null || uptime`;

function parseCpu(line: string): number | null {
  const idle = line.match(/(\d+[.,]\d+)\s*id/);
  if (!idle) return null;
  return Math.round((100 - parseFloat(idle[1].replace(",", "."))) * 10) / 10;
}

function parseRam(line: string): number | null {
  const parts = line.split(/\s+/);
  const total = Number(parts[1]);
  const used = Number(parts[2]);
  if (!total || Number.isNaN(used)) return null;
  return Math.round((used / total) * 1000) / 10;
}

function parseDisk(line: string): number | null {
  const match = line.match(/(\d+)%/);
  return match ? Number(match[1]) : null;
}

export async function collectServerMetrics(serverId: string): Promise<void> {
  const db = getDb();
  const server = db
    .prepare("SELECT id, name, online FROM servers WHERE id = ? AND deleted_at IS NULL")
    .get(serverId) as { id: string; name: string; online: number } | undefined;
  if (!server) throw new Error("Server not found");

  let cpu: number | null = null;
  let ram: number | null = null;
  let disk: number | null = null;
  let uptime = "";
  let online = 0;

  try {
    const { output } = await execSsh(serverAuth(serverId), PROBE);
    const lines = output.split("\n").filter(Boolean);
    for (const line of lines) {
      if (line.includes("%Cpu")) cpu = parseCpu(line);
      else if (line.startsWith("Mem")) ram = parseRam(line);
      else if (line.includes("%")) disk = disk ?? parseDisk(line);
      else if (line.includes("up")) uptime = line.trim();
    }
    online = 1;
  } catch {
    online = 0;
  }

  db.prepare(
    `INSERT INTO server_metrics (id, server_id, cpu, ram, disk, uptime, online, at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(uid(), serverId, cpu, ram, disk, uptime, online, nowIso());
  db.prepare("UPDATE servers SET online = ?, updated_at = ? WHERE id = ?")
    .run(online, nowIso(), serverId);

  if (server.online === 1 && online === 0) {
    notifyAdmins("alert", `Server offline: ${server.name}`, "Health probe failed", "/admin/servers");
  } else if (server.online === 0 && online === 1) {
    notifyAdmins("info", `Server back online: ${server.name}`, "", "/admin/servers");
  }

  const cutoff = new Date(
    Date.now() - METRIC_RETENTION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  db.prepare("DELETE FROM server_metrics WHERE at < ?").run(cutoff);
}
