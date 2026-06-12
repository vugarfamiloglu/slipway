"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { toast } from "@/components/Toaster";
import { api, timeAgo } from "@/lib/client";
import type { DeviceRow } from "@/lib/types";

function describeAgent(ua: string): string {
  if (!ua) return "Unknown device";
  if (ua.includes("Edg/")) return "Microsoft Edge";
  if (ua.includes("Chrome/")) return "Chrome";
  if (ua.includes("Firefox/")) return "Firefox";
  if (ua.includes("Safari/")) return "Safari";
  return ua.slice(0, 60);
}

export default function DevicesPage() {
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [revokeTarget, setRevokeTarget] = useState<DeviceRow | null>(null);

  const load = useCallback(() => {
    api<DeviceRow[]>("/api/devices").then(setDevices).catch(() => undefined);
  }, []);

  useEffect(load, [load]);

  const revoke = async () => {
    const target = revokeTarget;
    setRevokeTarget(null);
    if (!target) return;
    await api(`/api/devices?id=${target.id}`, { method: "DELETE" });
    toast("info", "Session revoked");
    load();
  };

  return (
    <AppShell
      header={{
        crumb: "ACCOUNT",
        title: "Devices",
        subtitle: "active sign-ins for your account",
      }}
    >
      <section className="panel">
        <table className="table">
          <thead>
            <tr>
              <th>Device</th>
              <th>IP</th>
              <th>Signed in</th>
              <th>Last seen</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => (
              <tr key={device.id}>
                <td>
                  {describeAgent(device.user_agent)}{" "}
                  {device.current && <span className="badge badge-success">This device</span>}
                </td>
                <td>
                  <code>{device.ip || "—"}</code>
                </td>
                <td>{timeAgo(device.created_at)}</td>
                <td>{timeAgo(device.last_seen)}</td>
                <td className="table-actions">
                  {!device.current && (
                    <button className="btn btn-small btn-danger" onClick={() => setRevokeTarget(device)}>
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <ConfirmModal
        open={revokeTarget !== null}
        title="Revoke session"
        message="That device will be signed out immediately."
        confirmLabel="Revoke"
        danger
        onConfirm={revoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </AppShell>
  );
}
