"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { ServerRow, TargetKind } from "@/lib/types";
import { Modal } from "./Modal";
import { PasswordInput } from "./PasswordInput";
import { toast } from "./Toaster";

interface Props {
  open: boolean;
  projectId: string;
  onClose: () => void;
  onCreated: () => void;
}

const KIND_LABELS: Record<TargetKind, string> = {
  git: "Git — commit & push to a remote (GitHub, GitLab, ...)",
  ftp: "FTP — upload to shared hosting (Hostinger, Buludhost, ...)",
  ssh: "SSH/SFTP — VPS/VDS: upload, git pull, or docker compose",
};

const BUILD_PRESETS: Record<string, string> = {
  "": "",
  node: "npm install && npm run build && pm2 restart app",
  laravel: "composer install --no-dev && php artisan migrate --force && php artisan optimize",
  go: "go build -o app . && systemctl restart app",
  rust: "cargo build --release && systemctl restart app",
  python: "pip install -r requirements.txt && systemctl restart app",
};

const SCHEDULES = [
  { value: "", label: "Manual only" },
  { value: "every:30", label: "Every 30 minutes" },
  { value: "every:60", label: "Every hour" },
  { value: "every:360", label: "Every 6 hours" },
  { value: "daily:03:00", label: "Daily at 03:00" },
];

const EMPTY = {
  name: "",
  branch: "main",
  remoteUrl: "",
  host: "",
  port: "",
  user: "",
  username: "",
  password: "",
  privateKey: "",
  remoteDir: "",
  secure: false,
  postCommand: "",
  method: "upload",
  serverId: "",
  schedule: "",
  snapshot: false,
};

export function TargetForm({ open, projectId, onClose, onCreated }: Props) {
  const [kind, setKind] = useState<TargetKind>("git");
  const [form, setForm] = useState({ ...EMPTY });
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    api<{ servers: ServerRow[] }>("/api/servers")
      .then((data) => setServers(data.servers))
      .catch(() => setServers([]));
  }, [open]);

  const set = (field: string, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const buildConfig = (): Record<string, unknown> => {
    if (kind === "git") {
      return { branch: form.branch || "main", remoteUrl: form.remoteUrl };
    }
    if (kind === "ftp") {
      return {
        host: form.host,
        port: form.port ? Number(form.port) : 21,
        user: form.user,
        password: form.password,
        remoteDir: form.remoteDir,
        secure: form.secure,
      };
    }
    return {
      host: form.host,
      port: form.port ? Number(form.port) : 22,
      username: form.username,
      password: form.password,
      privateKey: form.privateKey,
      remoteDir: form.remoteDir,
      postCommand: form.postCommand,
      method: form.method,
      branch: form.branch || "main",
      snapshot: form.snapshot,
    };
  };

  const submit = async () => {
    if (!form.name.trim()) {
      toast("warn", "Give the target a name");
      return;
    }
    setBusy(true);
    try {
      await api("/api/targets", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          kind,
          name: form.name,
          serverId: form.serverId,
          schedule: form.schedule,
          config: buildConfig(),
        }),
      });
      toast("success", "Deploy target added");
      setForm({ ...EMPTY });
      onCreated();
      onClose();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not save target");
    } finally {
      setBusy(false);
    }
  };

  const usingServer = kind === "ssh" && form.serverId !== "";

  return (
    <Modal open={open} title="New deploy target" onClose={onClose} wide>
      <div className="form-grid">
        <label className="field span-2">
          <span>Kind</span>
          <select
            className="input"
            value={kind}
            onChange={(e) => setKind(e.target.value as TargetKind)}
          >
            {(Object.keys(KIND_LABELS) as TargetKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </label>

        <label className="field span-2">
          <span>Target name</span>
          <input
            className="input"
            value={form.name}
            placeholder={kind === "git" ? "GitHub main" : kind === "ftp" ? "Hostinger production" : "Hetzner VPS"}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>

        {kind === "git" && (
          <>
            <label className="field">
              <span>Branch</span>
              <input
                className="input"
                value={form.branch}
                onChange={(e) => set("branch", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Remote URL (optional — set once)</span>
              <input
                className="input"
                value={form.remoteUrl}
                placeholder="https://github.com/user/repo.git"
                onChange={(e) => set("remoteUrl", e.target.value)}
              />
            </label>
          </>
        )}

        {kind === "ssh" && (
          <>
            <label className="field">
              <span>Server (from registry)</span>
              <select
                className="input"
                value={form.serverId}
                onChange={(e) => set("serverId", e.target.value)}
              >
                <option value="">— enter manually —</option>
                {servers.map((server) => (
                  <option key={server.id} value={server.id}>
                    {server.name} ({server.host})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Mode</span>
              <select
                className="input"
                value={form.method}
                onChange={(e) => set("method", e.target.value)}
              >
                <option value="upload">Upload files (SFTP)</option>
                <option value="git-pull">git pull on server</option>
                <option value="docker">docker compose up</option>
              </select>
            </label>
          </>
        )}

        {kind !== "git" && !usingServer && (
          <>
            <label className="field">
              <span>Host</span>
              <input
                className="input"
                value={form.host}
                placeholder={kind === "ftp" ? "ftp.example.com" : "203.0.113.10"}
                onChange={(e) => set("host", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Port</span>
              <input
                className="input"
                value={form.port}
                placeholder={kind === "ftp" ? "21" : "22"}
                onChange={(e) => set("port", e.target.value)}
              />
            </label>
            <label className="field">
              <span>{kind === "ftp" ? "FTP user" : "SSH username"}</span>
              <input
                className="input"
                value={kind === "ftp" ? form.user : form.username}
                autoComplete="off"
                onChange={(e) => set(kind === "ftp" ? "user" : "username", e.target.value)}
              />
            </label>
            <label className="field">
              <span>Password{kind === "ssh" ? " (or key below)" : ""}</span>
              <PasswordInput
                value={form.password}
                autoComplete="new-password"
                onChange={(v) => set("password", v)}
              />
            </label>
          </>
        )}

        {kind !== "git" && (
          <label className="field span-2">
            <span>Remote directory</span>
            <input
              className="input input-mono"
              value={form.remoteDir}
              placeholder={kind === "ftp" ? "public_html" : "/var/www/app"}
              onChange={(e) => set("remoteDir", e.target.value)}
            />
          </label>
        )}

        {kind === "ftp" && (
          <label className="field-check span-2">
            <input
              type="checkbox"
              checked={form.secure}
              onChange={(e) => set("secure", e.target.checked)}
            />
            <span>Use FTPS (explicit TLS)</span>
          </label>
        )}

        {kind === "ssh" && (
          <>
            {form.method === "git-pull" && (
              <label className="field">
                <span>Branch</span>
                <input
                  className="input"
                  value={form.branch}
                  onChange={(e) => set("branch", e.target.value)}
                />
              </label>
            )}
            {!usingServer && (
              <label className="field span-2">
                <span>Private key (optional, OpenSSH format)</span>
                <textarea
                  className="input input-mono"
                  rows={3}
                  value={form.privateKey}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  onChange={(e) => set("privateKey", e.target.value)}
                />
              </label>
            )}
            {form.method !== "docker" && (
              <>
                <label className="field">
                  <span>Build preset</span>
                  <select
                    className="input"
                    defaultValue=""
                    onChange={(e) => set("postCommand", BUILD_PRESETS[e.target.value] ?? "")}
                  >
                    <option value="">— none —</option>
                    <option value="node">Node.js (npm + pm2)</option>
                    <option value="laravel">PHP Laravel</option>
                    <option value="go">Go</option>
                    <option value="rust">Rust</option>
                    <option value="python">Python</option>
                  </select>
                </label>
                <label className="field span-2">
                  <span>Post-deploy command</span>
                  <input
                    className="input input-mono"
                    value={form.postCommand}
                    placeholder="cd /var/www/app && npm install && pm2 restart app"
                    onChange={(e) => set("postCommand", e.target.value)}
                  />
                </label>
              </>
            )}
            {form.method === "upload" && (
              <label className="field-check span-2">
                <input
                  type="checkbox"
                  checked={form.snapshot}
                  onChange={(e) => set("snapshot", e.target.checked)}
                />
                <span>
                  Keep a rollback snapshot
                  <small>copies the previous remote state before each upload</small>
                </span>
              </label>
            )}
          </>
        )}

        <label className="field span-2">
          <span>Schedule</span>
          <select
            className="input"
            value={form.schedule}
            onChange={(e) => set("schedule", e.target.value)}
          >
            {SCHEDULES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="modal-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={busy} onClick={submit}>
          Add target
        </button>
      </div>
    </Modal>
  );
}
