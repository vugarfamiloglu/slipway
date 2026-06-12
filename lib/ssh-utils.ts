// Shared SSH helpers: exec a command and capture output; resolve target
// credentials either from the target config or a registered server.

import { Client as SshClient } from "ssh2";
import { getDb } from "./db";
import { decryptJson } from "./vault";

export interface SshAuth {
  host: string;
  port: number;
  username: string;
  password?: string;
  privateKey?: string;
}

export function connectOptions(auth: SshAuth) {
  return {
    host: auth.host,
    port: auth.port || 22,
    username: auth.username,
    password: auth.password || undefined,
    privateKey: auth.privateKey || undefined,
    readyTimeout: 25_000,
  };
}

export function execSsh(
  auth: SshAuth,
  command: string,
  onLine?: (line: string) => void
): Promise<{ code: number; output: string }> {
  return new Promise((resolve, reject) => {
    const conn = new SshClient();
    let output = "";
    const append = (chunk: Buffer) => {
      const text = chunk.toString();
      output += text;
      if (onLine) text.split("\n").filter(Boolean).forEach((l) => onLine(l.trimEnd()));
    };
    conn
      .on("ready", () => {
        conn.exec(command, (err, stream) => {
          if (err) {
            conn.end();
            return reject(err);
          }
          stream.on("data", append).stderr.on("data", append);
          stream.on("close", (code: number) => {
            conn.end();
            resolve({ code: code ?? 0, output });
          });
        });
      })
      .on("error", reject)
      .connect(connectOptions(auth));
  });
}

interface ServerAuthConfig {
  username: string;
  password?: string;
  privateKey?: string;
}

export function serverAuth(serverId: string): SshAuth {
  const server = getDb()
    .prepare(
      "SELECT host, port, auth_enc FROM servers WHERE id = ? AND deleted_at IS NULL"
    )
    .get(serverId) as { host: string; port: number; auth_enc: string } | undefined;
  if (!server) throw new Error("Server not found");
  const auth = decryptJson<ServerAuthConfig>(server.auth_enc);
  return {
    host: server.host,
    port: server.port,
    username: auth.username,
    password: auth.password,
    privateKey: auth.privateKey,
  };
}
