"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Modal } from "@/components/Modal";
import { PasswordInput } from "@/components/PasswordInput";
import { toast } from "@/components/Toaster";
import { api, timeAgo } from "@/lib/client";
import type { DockerContainer, ServerRow } from "@/lib/types";

function MetricBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="metric-row">
      <span className="metric-label">{label}</span>
      <div className="metric-bar">
        <div
          className={`metric-fill${(value ?? 0) > 85 ? " is-hot" : ""}`}
          style={{ width: `${Math.min(100, value ?? 0)}%` }}
        />
      </div>
      <span className="metric-value">{value === null ? "—" : `${value}%`}</span>
    </div>
  );
}

export default function AdminServersPage() {
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServerRow | null>(null);
  const [dockerFor, setDockerFor] = useState<ServerRow | null>(null);
  const [containers, setContainers] = useState<DockerContainer[] | null>(null);
  const [logsText, setLogsText] = useState("");
  const [busy, setBusy] = useState("");
  const [form, setForm] = useState({
    name: "",
    kind: "vps",
    host: "",
    port: "22",
    username: "",
    password: "",
    privateKey: "",
    monitor: true,
  });

  const load = useCallback(() => {
    api<{ servers: ServerRow[] }>("/api/servers")
      .then((data) => setServers(data.servers))
      .catch(() => undefined);
  }, []);

  useEffect(load, [load]);

  const create = async () => {
    try {
      await api("/api/servers", { method: "POST", body: JSON.stringify(form) });
      toast("success", "Server registered");
      setCreateOpen(false);
      setForm({ ...form, name: "", host: "", password: "", privateKey: "" });
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not add server");
    }
  };

  const check = async (server: ServerRow) => {
    setBusy(server.id);
    try {
      await api(`/api/servers/${server.id}/check`, { method: "POST" });
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Probe failed");
    } finally {
      setBusy("");
    }
  };

  const toggleMonitor = async (server: ServerRow) => {
    await api(`/api/servers/${server.id}`, {
      method: "PATCH",
      body: JSON.stringify({ monitor: server.monitor !== 1 }),
    });
    load();
  };

  const openDocker = async (server: ServerRow) => {
    setDockerFor(server);
    setContainers(null);
    setLogsText("");
    try {
      setContainers(await api<DockerContainer[]>(`/api/servers/${server.id}/docker`));
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Docker list failed");
      setContainers([]);
    }
  };

  const dockerOp = async (container: string, op: string) => {
    if (!dockerFor) return;
    setBusy(container + op);
    try {
      const result = await api<{ output: string }>(`/api/servers/${dockerFor.id}/docker`, {
        method: "POST",
        body: JSON.stringify({ container, op }),
      });
      if (op === "logs") setLogsText(result.output || "(no output)");
      else {
        toast("success", `${op} ${container} done`);
        openDocker(dockerFor);
      }
    } catch (e) {
      toast("error", e instanceof Error ? e.message : `${op} failed`);
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    await api(`/api/servers/${target.id}`, { method: "DELETE" });
    toast("info", "Server removed");
    load();
  };

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Servers",
        subtitle: `${servers.filter((s) => s.online === 1).length}/${servers.length} online`,
        action: (
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            + Add server
          </button>
        ),
      }}
    >
      {servers.length === 0 && (
        <p className="empty-state">
          Register your VPS/VDS machines to monitor them and reuse their credentials in deploy targets.
        </p>
      )}
      <div className="card-grid">
        {servers.map((server) => (
          <section key={server.id} className="panel server-card">
            <h2 className="panel-title">
              <span>
                <span className={`live-dot${server.online ? "" : " is-down"}`} />{" "}
                {server.name}
              </span>
              <span className="kind-chip">{server.kind}</span>
            </h2>
            <p className="hint">
              <code>
                {server.host}:{server.port}
              </code>
            </p>
            <MetricBar label="CPU" value={server.lastMetric?.cpu ?? null} />
            <MetricBar label="RAM" value={server.lastMetric?.ram ?? null} />
            <MetricBar label="Disk" value={server.lastMetric?.disk ?? null} />
            {server.lastMetric && (
              <p className="hint">
                {server.lastMetric.uptime || ""} · checked {timeAgo(server.lastMetric.at)}
              </p>
            )}
            <div className="server-actions">
              <button className="btn btn-small" disabled={busy === server.id} onClick={() => check(server)}>
                {busy === server.id ? "Probing ..." : "Check now"}
              </button>
              <button className="btn btn-small" onClick={() => openDocker(server)}>
                Docker
              </button>
              <label className="field-check">
                <input
                  type="checkbox"
                  checked={server.monitor === 1}
                  onChange={() => toggleMonitor(server)}
                />
                <span>Auto-monitor</span>
              </label>
              <button className="icon-btn" aria-label="Remove server" onClick={() => setDeleteTarget(server)}>
                ✕
              </button>
            </div>
          </section>
        ))}
      </div>

      <Modal open={createOpen} title="Register server" onClose={() => setCreateOpen(false)} wide>
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="field">
            <span>Type</span>
            <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="shared">Shared hosting</option>
              <option value="vps">VPS</option>
              <option value="vds">VDS</option>
              <option value="dedicated">Dedicated</option>
            </select>
          </label>
          <label className="field">
            <span>Host</span>
            <input className="input" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} />
          </label>
          <label className="field">
            <span>SSH port</span>
            <input className="input" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} />
          </label>
          <label className="field">
            <span>SSH username</span>
            <input className="input" autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </label>
          <label className="field">
            <span>Password (or key below)</span>
            <PasswordInput value={form.password} autoComplete="new-password" onChange={(v) => setForm({ ...form, password: v })} />
          </label>
          <label className="field span-2">
            <span>Private key (optional)</span>
            <textarea
              className="input input-mono"
              rows={3}
              value={form.privateKey}
              onChange={(e) => setForm({ ...form, privateKey: e.target.value })}
            />
          </label>
          <label className="field-check span-2">
            <input type="checkbox" checked={form.monitor} onChange={(e) => setForm({ ...form, monitor: e.target.checked })} />
            <span>Collect CPU/RAM/disk metrics every 5 minutes</span>
          </label>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => setCreateOpen(false)}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!form.name || !form.host || !form.username}
            onClick={create}
          >
            Register
          </button>
        </div>
      </Modal>

      <Modal
        open={dockerFor !== null}
        title={`Docker — ${dockerFor?.name ?? ""}`}
        onClose={() => setDockerFor(null)}
        wide
      >
        {containers === null && <p className="empty-state">Listing containers ...</p>}
        {containers !== null && containers.length === 0 && (
          <p className="empty-state">No containers found (is Docker installed?).</p>
        )}
        <ul className="target-list">
          {containers?.map((c) => (
            <li key={c.name} className="target-item">
              <div className="target-info">
                <strong>{c.name}</strong>
                <small>
                  {c.image} · {c.status}
                </small>
              </div>
              {["start", "stop", "restart", "logs"].map((op) => (
                <button
                  key={op}
                  className="btn btn-small"
                  disabled={busy === c.name + op}
                  onClick={() => dockerOp(c.name, op)}
                >
                  {op}
                </button>
              ))}
            </li>
          ))}
        </ul>
        {logsText && <pre className="deploy-log">{logsText}</pre>}
      </Modal>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Remove server"
        message={`Remove "${deleteTarget?.name ?? ""}" from the registry? Stored credentials are deleted.`}
        confirmLabel="Remove"
        danger
        onConfirm={remove}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
