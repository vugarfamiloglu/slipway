import { Client } from "basic-ftp";
import fs from "node:fs";
import path from "node:path";
import { listProjectFiles, posixDirname, posixJoin } from "../files";

export interface FtpConfig {
  host: string;
  port?: number;
  user: string;
  password: string;
  remoteDir?: string;
  secure?: boolean;
}

type LogFn = (line: string) => void;

export async function deployFtp(
  root: string,
  config: FtpConfig,
  log: LogFn
): Promise<void> {
  if (!fs.existsSync(root)) {
    throw new Error(`Project folder does not exist: ${root}`);
  }
  const client = new Client(30_000);
  try {
    log(`Connecting to ftp://${config.host}:${config.port ?? 21} ...`);
    await client.access({
      host: config.host,
      port: config.port ?? 21,
      user: config.user,
      password: config.password,
      secure: config.secure ?? false,
    });
    const home = await client.pwd();
    const remoteDir = config.remoteDir?.trim() || "";
    const base = remoteDir.startsWith("/")
      ? remoteDir
      : posixJoin(home, remoteDir);
    log(`Connected. Uploading into ${base}`);

    const files = listProjectFiles(root);
    let uploaded = 0;
    let currentDir = "";
    for (const rel of files) {
      const remotePath = posixJoin(base, rel);
      const dir = posixDirname(remotePath);
      if (dir !== currentDir) {
        await client.ensureDir(dir);
        currentDir = dir;
      }
      await client.uploadFrom(
        path.join(root, ...rel.split("/")),
        remotePath.split("/").pop() as string
      );
      uploaded += 1;
      if (uploaded % 25 === 0) log(`Uploaded ${uploaded}/${files.length} files ...`);
    }
    log(`Done. ${uploaded} files uploaded.`);
  } finally {
    client.close();
  }
}
