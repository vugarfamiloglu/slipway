"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { SessionControl } from "@/components/SessionControl";
import { TaskBoard } from "@/components/TaskBoard";
import { ProgressBar, StatusBadge } from "@/components/StatusBadge";
import { api, timeAgo } from "@/lib/client";
import type { ProjectSummary, TaskRow } from "@/lib/types";

export default function DevHome() {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  const load = useCallback(() => {
    api<TaskRow[]>("/api/tasks").then(setTasks).catch(() => undefined);
    api<ProjectSummary[]>("/api/projects").then(setProjects).catch(() => undefined);
  }, []);

  useEffect(load, [load]);

  return (
    <AppShell
      header={{
        crumb: "DECK",
        title: "My Watch",
        subtitle: "start a session, then code in any editor",
        action: (
          <a className="btn" href="/api/reports?type=my-sessions&days=30&format=csv">
            ⤓ My sessions (CSV)
          </a>
        ),
      }}
    >
      <SessionControl onChanged={load} />

      <h2 className="section-title">My projects</h2>
      {projects.length === 0 ? (
        <p className="empty-state">
          You are not assigned to any project yet — ask the admin to add you.
        </p>
      ) : (
        <div className="card-grid">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/dev/projects/${project.id}`}
              className="project-card"
            >
              <div className="project-card-head">
                <h3>{project.name}</h3>
                <StatusBadge value={project.status} />
              </div>
              <ProgressBar value={project.computedProgress} />
              <div className="project-meta">
                <span>
                  {project.taskCounts.done}/{project.taskCounts.total} tasks
                </span>
                <span>
                  {project.lastDeploymentAt
                    ? `launched ${timeAgo(project.lastDeploymentAt)}`
                    : "never launched"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <h2 className="section-title">My tasks</h2>
      <TaskBoard tasks={tasks} onChanged={load} />
    </AppShell>
  );
}
