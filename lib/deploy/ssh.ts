import SftpClient from "ssh2-sftp-client";
import { Client as SshClient } from "ssh2";
import fs from "node:fs";
import path from "node:path";
import { listProjectFiles, posixDirname, posixJoin } from "../files";

export interface SshConfig {
  host: string;
  port?: number;
  username: string;
  password?: string;
  privateKey?: string;
  remoteDir?: string;
  postCommand?: string;
}

type LogFn = (line: string) => void;

function connectOptions(config: SshConfig) {
  return {
    host: config.host,
    port: config.port ?? 22,
    username: config.username,
    password: config.password || undefined,
    privateKey: config.privateKey || undefined,
    readyTimeout: 30_000,
  };
}

export async function deploySsh(
  root: string,
  config: SshConfig,
  log: LogFn
): Promise<void> {
  if (!fs.existsSync(root)) {
    throw new Error(`Project folder does not exist: ${root}`);
  }
  const sftp = new SftpClient();
  try {
    log(`Connecting to ssh://${config.host}:${config.port ?? 22} ...`);
    await sftp.connect(connectOptions(config));
    const home = await sftp.cwd();
    const remoteDir = config.remoteDir?.trim() || "";
    const base = remoteDir.startsWith("/")
      ? remoteDir
      : posixJoin(home, remoteDir);
    log(`Connected. Uploading into ${base}`);

    const files = listProjectFiles(root);
    const knownDirs = new Set<string>();
    let uploaded = 0;
    for (const rel of files) {
      const remotePath = posixJoin(base, rel);
      const dir = posixDirname(remotePath);
      if (!knownDirs.has(dir)) {
        const exists = await sftp.exists(dir);
        if (!exists) await sftp.mkdir(dir, true);
        knownDirs.add(dir);
      }
      await sftp.fastPut(path.join(root, ...rel.split("/")), remotePath);
      uploaded += 1;
      if (uploaded % 25 === 0) log(`Uploaded ${uploaded}/${files.length} files ...`);
    }
    log(`Done. ${uploaded} files uploaded.`);
  } finally {
    await sftp.end().catch(() => undefined);
  }

  if (config.postCommand?.trim()) {
    log(`Running post-deploy command: ${config.postCommand}`);
    await execRemote(config, config.postCommand.trim(), log);
  }
}

function execRemote(config: SshConfig, command: string, log: LogFn): Promise<void> {
  return new Promise((resolve, reject) => {
    const conn = new SshClient();
    conn
      .on("ready", () => {
        conn.exec(command, (err, stream) => {
          if (err) {
            conn.end();
            return reject(err);
          }
          stream
            .on("data", (chunk: Buffer) => log(chunk.toString().trimEnd()))
            .stderr.on("data", (chunk: Buffer) => log(chunk.toString().trimEnd()));
          stream.on("close", (code: number) => {
            conn.end();
            if (code === 0) resolve();
            else reject(new Error(`Post-deploy command exited with code ${code}`));
          });
        });
      })
      .on("error", reject)
      .connect(connectOptions(config));
  });
}
