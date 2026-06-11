"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { TargetKind } from "@/lib/types";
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
  ssh: "SSH/SFTP — upload to a VPS/VDS (Contabo, Hetzner, ...)",
};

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
};

export function TargetForm({ open, projectId, onClose, onCreated }: Props) {
  const [kind, setKind] = useState<TargetKind>("git");
  const [form, setForm] = useState({ ...EMPTY });
  const [busy, setBusy] = useState(false);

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

        {kind !== "git" && (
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
              <span>Password{kind === "ssh" ? " (or use a key below)" : ""}</span>
              <PasswordInput
                value={form.password}
                autoComplete="new-password"
                onChange={(v) => set("password", v)}
              />
            </label>
            <label className="field span-2">
              <span>Remote directory</span>
              <input
                className="input"
                value={form.remoteDir}
                placeholder={kind === "ftp" ? "public_html" : "/var/www/app"}
                onChange={(e) => set("remoteDir", e.target.value)}
              />
            </label>
          </>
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
            <label className="field span-2">
              <span>Post-deploy command (optional)</span>
              <input
                className="input input-mono"
                value={form.postCommand}
                placeholder="cd /var/www/app && npm install && pm2 restart app"
                onChange={(e) => set("postCommand", e.target.value)}
              />
            </label>
          </>
        )}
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
