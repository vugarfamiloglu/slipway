// Docker operations on a registered server, over SSH.

import { execSsh, serverAuth } from "./ssh-utils";
import type { DockerContainer } from "./types";
import { badRequest } from "./errors";

const OPS = new Set(["start", "stop", "restart"]);

export async function listContainers(serverId: string): Promise<DockerContainer[]> {
  const { code, output } = await execSsh(
    serverAuth(serverId),
    `docker ps -a --format '{{.Names}}|{{.Status}}|{{.Image}}'`
  );
  if (code !== 0) throw new Error(`docker ps failed: ${output.slice(0, 300)}`);
  return output
    .split("\n")
    .filter((line) => line.includes("|"))
    .map((line) => {
      const [name, status, image] = line.split("|");
      return { name: name.trim(), status: status.trim(), image: image.trim() };
    });
}

function safeName(name: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name)) {
    throw badRequest("Invalid container name");
  }
  return name;
}

export async function containerAction(
  serverId: string,
  container: string,
  op: string
): Promise<string> {
  const name = safeName(container);
  if (op === "logs") {
    const { output } = await execSsh(
      serverAuth(serverId),
      `docker logs --tail 200 ${name} 2>&1`
    );
    return output;
  }
  if (!OPS.has(op)) throw badRequest("Unsupported docker operation");
  const { code, output } = await execSsh(serverAuth(serverId), `docker ${op} ${name}`);
  if (code !== 0) throw new Error(output.slice(0, 300));
  return output;
}
