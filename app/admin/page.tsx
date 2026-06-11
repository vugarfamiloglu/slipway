"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ActivityFeed } from "@/components/ActivityFeed";
import { StatusBadge } from "@/components/StatusBadge";
import { api, formatElapsed, timeAgo } from "@/lib/client";
import type { AdminStats } from "@/lib/types";

const POLL_MS = 8000;

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);

  const load = useCallback(() => {
    api<AdminStats>("/api/stats").then(setStats).catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Operations Overview",
        subtitle: "live across all projects",
      }}
    >
      <div className="stat-row">
        <div className="stat-card">
          <span className="stat-value">{stats?.counts.activeProjects ?? "—"}</span>
          <span className="stat-label">Active projects</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats?.counts.openTasks ?? "—"}</span>
          <span className="stat-label">Open tasks</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats?.counts.deploysToday ?? "—"}</span>
          <span className="stat-label">Launches today</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats?.counts.eventsToday ?? "—"}</span>
          <span className="stat-label">File changes today</span>
        </div>
      </div>

      <div className="two-col">
        <section className="panel">
          <h2 className="panel-title">On watch now</h2>
          {!stats || stats.activeSessions.length === 0 ? (
            <p className="empty-state">Nobody is on watch right now.</p>
          ) : (
            <ul className="watch-list">
              {stats.activeSessions.map((s) => (
                <li key={s.id} className="watch-item">
                  <span className="live-dot" />
                  <strong>{s.userName}</strong>
                  <span className="watch-project">{s.projectName}</span>
                  <span className="watch-timer">{formatElapsed(s.started_at)}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="panel-title">Recent launches</h2>
          {!stats || stats.recentDeployments.length === 0 ? (
            <p className="empty-state">No deployments yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Target</th>
                  <th>By</th>
                  <th>Status</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentDeployments.map((d) => (
                  <tr key={d.id}>
                    <td>{d.projectName}</td>
                    <td>
                      {d.targetName} <span className="kind-chip">{d.kind}</span>
                    </td>
                    <td>{d.userName ?? "—"}</td>
                    <td>
                      <StatusBadge value={d.status} />
                    </td>
                    <td>{timeAgo(d.started_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="panel">
          <h2 className="panel-title">Live file activity</h2>
          <ActivityFeed events={stats?.recentEvents ?? []} />
        </section>
      </div>
    </AppShell>
  );
}
