"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProgressBar, StatusBadge } from "@/components/StatusBadge";
import { api, initials, timeAgo } from "@/lib/client";
import type { MilestoneRow, ProjectSummary } from "@/lib/types";

export default function InvestorPortfolio() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [milestones, setMilestones] = useState<Record<string, MilestoneRow[]>>({});

  useEffect(() => {
    api<ProjectSummary[]>("/api/projects")
      .then(async (list) => {
        setProjects(list);
        const entries = await Promise.all(
          list.map(async (project) => {
            const items = await api<MilestoneRow[]>(
              `/api/projects/${project.id}/milestones`
            ).catch(() => [] as MilestoneRow[]);
            return [project.id, items] as const;
          })
        );
        setMilestones(Object.fromEntries(entries));
      })
      .catch(() => undefined);
  }, []);

  return (
    <AppShell
      header={{
        crumb: "PORTFOLIO",
        title: "Fleet Overview",
        subtitle: `${projects.length} project${projects.length === 1 ? "" : "s"} under sail`,
        action: (
          <a className="btn" href="/api/reports?type=investor-progress&format=csv">
            ⤓ Progress report (CSV)
          </a>
        ),
      }}
    >
      {projects.length === 0 ? (
        <p className="empty-state">
          No projects are linked to your account yet — the admin assigns them.
        </p>
      ) : (
        <div className="portfolio-grid">
          {projects.map((project) => (
            <article key={project.id} className="portfolio-card">
              <div className="project-card-head">
                <h3>{project.name}</h3>
                <StatusBadge value={project.status} />
              </div>
              {project.description && (
                <p className="project-desc">{project.description}</p>
              )}
              <ProgressBar value={project.computedProgress} />

              <div className="portfolio-row">
                <span className="portfolio-label">Crew</span>
                <div className="avatar-row">
                  {project.members.length === 0 && <span className="hint">not staffed yet</span>}
                  {project.members.map((member) => (
                    <span
                      key={member.id}
                      className="side-avatar"
                      title={member.display_name}
                    >
                      {initials(member.display_name)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="portfolio-row">
                <span className="portfolio-label">Last launch</span>
                <span>
                  {project.lastDeploymentAt
                    ? timeAgo(project.lastDeploymentAt)
                    : "not launched yet"}
                </span>
              </div>

              {(milestones[project.id]?.length ?? 0) > 0 && (
                <div className="portfolio-milestones">
                  <span className="portfolio-label">Milestones</span>
                  <ul className="milestone-list">
                    {milestones[project.id].map((m) => (
                      <li key={m.id} className={m.done === 1 ? "is-done" : ""}>
                        <span className="milestone-mark">{m.done === 1 ? "✓" : "○"}</span>
                        {m.title}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
