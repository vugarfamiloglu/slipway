import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "better-sqlite3",
    "bcryptjs",
    "ssh2",
    "ssh2-sftp-client",
    "basic-ftp",
    "chokidar",
  ],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
