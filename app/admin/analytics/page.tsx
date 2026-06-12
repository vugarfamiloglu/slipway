"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/client";
import type { AnalyticsData } from "@/lib/types";

function Bar({ label, value, max, suffix = "" }: { label: string; value: number; max: number; suffix?: string }) {
  const width = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="chart-row">
      <span className="chart-label">{label}</span>
      <div className="chart-bar">
        <div className="chart-fill" style={{ width: `${width}%` }} />
      </div>
      <span className="chart-value">
        {value}
        {suffix}
      </span>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    api<AnalyticsData>(`/api/analytics?days=${days}`).then(setData).catch(() => undefined);
  }, [days]);

  const maxDeploys = Math.max(1, ...(data?.deploysPerProject.map((p) => p.total) ?? [1]));
  const maxHours = Math.max(1, ...(data?.hoursPerDev.map((d) => d.activeH) ?? [1]));
  const maxTasks = Math.max(1, ...(data?.tasksByStatus.map((t) => t.count) ?? [1]));

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Analytics",
        subtitle: `last ${days} days`,
        action: (
          <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
          </select>
        ),
      }}
    >
      <div className="stat-row">
        <div className="stat-card">
          <span className="stat-value">{data?.successRate ?? "—"}%</span>
          <span className="stat-label">Deploy success rate</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data?.avgTaskCompletionDays ?? "—"}</span>
          <span className="stat-label">Avg task completion (days)</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data?.projectCompletionRate ?? "—"}%</span>
          <span className="stat-label">Projects completed</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">
            {data?.hoursPerDev.reduce((sum, d) => sum + d.activeH, 0).toFixed(0) ?? "—"}h
          </span>
          <span className="stat-label">Team active hours</span>
        </div>
      </div>

      <div className="two-col">
        <section className="panel">
          <h2 className="panel-title">Launches per project</h2>
          {data?.deploysPerProject.length === 0 && <p className="empty-state">No deployments in range.</p>}
          {data?.deploysPerProject.map((p) => (
            <Bar key={p.name} label={p.name} value={p.total} max={maxDeploys} />
          ))}

          <h2 className="panel-title">Tasks by status</h2>
          {data?.tasksByStatus.map((t) => (
            <Bar key={t.status} label={t.status.replace("_", " ")} value={t.count} max={maxTasks} />
          ))}
        </section>

        <section className="panel">
          <h2 className="panel-title">Active hours per developer</h2>
          {data?.hoursPerDev.length === 0 && <p className="empty-state">No sessions in range.</p>}
          {data?.hoursPerDev.map((dev) => (
            <Bar key={dev.name} label={dev.name} value={dev.activeH} max={maxHours} suffix="h" />
          ))}
        </section>
      </div>
    </AppShell>
  );
}
