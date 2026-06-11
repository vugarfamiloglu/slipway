"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { ProgressBar, StatusBadge } from "@/components/StatusBadge";
import { toast } from "@/components/Toaster";
import { api, timeAgo } from "@/lib/client";
import type { ProjectSummary, UserRow } from "@/lib/types";

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [investors, setInvestors] = useState<UserRow[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    repoPath: "",
    investorId: "",
  });

  const load = useCallback(() => {
    api<ProjectSummary[]>("/api/projects").then(setProjects).catch(() => undefined);
    api<UserRow[]>("/api/users")
      .then((users) => setInvestors(users.filter((u) => u.role === "investor")))
      .catch(() => undefined);
  }, []);

  useEffect(load, [load]);

  const create = async () => {
    if (!form.name.trim()) {
      toast("warn", "Project needs a name");
      return;
    }
    try {
      await api("/api/projects", { method: "POST", body: JSON.stringify(form) });
      toast("success", "Project created");
      setCreateOpen(false);
      setForm({ name: "", description: "", repoPath: "", investorId: "" });
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not create project");
    }
  };

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Projects",
        subtitle: `${projects.length} in the yard`,
        action: (
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            + New project
          </button>
        ),
      }}
    >
      {projects.length === 0 ? (
        <p className="empty-state">
          The yard is empty. Create the first project and point it at a local folder.
        </p>
      ) : (
        <div className="card-grid">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/admin/projects/${project.id}`}
              className="project-card"
            >
              <div className="project-card-head">
                <h3>{project.name}</h3>
                <StatusBadge value={project.status} />
              </div>
              {project.description && <p className="project-desc">{project.description}</p>}
              <ProgressBar value={project.computedProgress} />
              <div className="project-meta">
                <span>
                  {project.taskCounts.done}/{project.taskCounts.total} tasks
                </span>
                <span>{project.members.length} dev{project.members.length === 1 ? "" : "s"}</span>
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

      <Modal open={createOpen} title="New project" onClose={() => setCreateOpen(false)}>
        <div className="form-grid">
          <label className="field span-2">
            <span>Name</span>
            <input
              className="input"
              value={form.name}
              autoFocus
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="field span-2">
            <span>Description</span>
            <textarea
              className="input"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          <label className="field span-2">
            <span>Local folder (watched & deployed)</span>
            <input
              className="input input-mono"
              value={form.repoPath}
              placeholder="C:\Users\you\Desktop\My Projects\my-app"
              onChange={(e) => setForm({ ...form, repoPath: e.target.value })}
            />
          </label>
          <label className="field span-2">
            <span>Investor (optional)</span>
            <select
              className="input"
              value={form.investorId}
              onChange={(e) => setForm({ ...form, investorId: e.target.value })}
            >
              <option value="">— none —</option>
              {investors.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.display_name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => setCreateOpen(false)}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={create}>
            Create project
          </button>
        </div>
      </Modal>
    </AppShell>
  );
}
