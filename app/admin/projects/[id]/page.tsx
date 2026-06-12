"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Modal } from "@/components/Modal";
import { PromptModal } from "@/components/PromptModal";
import { ProgressBar } from "@/components/StatusBadge";
import { toast } from "@/components/Toaster";
import { api } from "@/lib/client";
import type { MilestoneRow, ProjectSummary, UserRow } from "@/lib/types";

export default function AdminProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [developers, setDevelopers] = useState<UserRow[]>([]);
  const [investors, setInvestors] = useState<UserRow[]>([]);
  const [addDev, setAddDev] = useState("");
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiTitle, setAiTitle] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const runAi = async (action: "project-summary" | "investor-report") => {
    setAiBusy(true);
    setAiTitle(action === "project-summary" ? "AI project summary" : "AI investor report");
    try {
      const result = await api<{ text: string }>("/api/ai", {
        method: "POST",
        body: JSON.stringify({ action, projectId: id }),
      });
      setAiText(result.text);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "AI request failed");
    } finally {
      setAiBusy(false);
    }
  };

  const load = useCallback(() => {
    api<ProjectSummary>(`/api/projects/${id}`).then(setProject).catch(() => undefined);
    api<MilestoneRow[]>(`/api/projects/${id}/milestones`)
      .then(setMilestones)
      .catch(() => undefined);
    api<UserRow[]>("/api/users")
      .then((users) => {
        setDevelopers(users.filter((u) => u.role === "developer"));
        setInvestors(users.filter((u) => u.role === "investor"));
      })
      .catch(() => undefined);
  }, [id]);

  useEffect(load, [load]);

  const save = async (patch: Record<string, unknown>) => {
    try {
      const updated = await api<ProjectSummary>(`/api/projects/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setProject(updated);
      toast("success", "Saved");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not save");
    }
  };

  const addMember = async () => {
    if (!addDev) return;
    try {
      await api(`/api/projects/${id}/members`, {
        method: "POST",
        body: JSON.stringify({ userId: addDev }),
      });
      setAddDev("");
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not add developer");
    }
  };

  const removeMember = async (userId: string) => {
    await api(`/api/projects/${id}/members?userId=${userId}`, { method: "DELETE" });
    load();
  };

  const addMilestone = async (title: string) => {
    setMilestoneOpen(false);
    if (!title) return;
    await api(`/api/projects/${id}/milestones`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
    load();
  };

  const toggleMilestone = async (m: MilestoneRow) => {
    await api(`/api/milestones/${m.id}`, {
      method: "PATCH",
      body: JSON.stringify({ done: m.done !== 1 }),
    });
    load();
  };

  const removeProject = async () => {
    setDeleteOpen(false);
    await api(`/api/projects/${id}`, { method: "DELETE" });
    toast("info", "Project archived");
    router.replace("/admin/projects");
  };

  if (!project) {
    return (
      <AppShell header={{ crumb: "COMMAND", title: "Project" }}>
        <p className="empty-state">Loading project ...</p>
      </AppShell>
    );
  }

  const memberIds = new Set(project.members.map((m) => m.id));

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: project.name,
        subtitle: `${project.computedProgress}% complete`,
        action: (
          <>
            <button className="btn" disabled={aiBusy} onClick={() => runAi("project-summary")}>
              ✦ Summary
            </button>
            <button className="btn" disabled={aiBusy} onClick={() => runAi("investor-report")}>
              ✦ Investor report
            </button>
            <button className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
              Archive
            </button>
          </>
        ),
      }}
    >
      <div className="two-col">
        <section className="panel">
          <h2 className="panel-title">Ship&apos;s papers</h2>
          <div className="form-grid">
            <label className="field span-2">
              <span>Name</span>
              <input
                className="input"
                defaultValue={project.name}
                onBlur={(e) => {
                  if (e.target.value !== project.name) save({ name: e.target.value });
                }}
              />
            </label>
            <label className="field span-2">
              <span>Description</span>
              <textarea
                className="input"
                rows={2}
                defaultValue={project.description}
                onBlur={(e) => {
                  if (e.target.value !== project.description)
                    save({ description: e.target.value });
                }}
              />
            </label>
            <label className="field span-2">
              <span>Local folder</span>
              <input
                className="input input-mono"
                defaultValue={project.repo_path}
                onBlur={(e) => {
                  if (e.target.value !== project.repo_path)
                    save({ repoPath: e.target.value });
                }}
              />
            </label>
            <label className="field">
              <span>Status</span>
              <select
                className="input"
                value={project.status}
                onChange={(e) => save({ status: e.target.value })}
              >
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="done">Done</option>
              </select>
            </label>
            <label className="field">
              <span>Investor</span>
              <select
                className="input"
                value={project.investor_id ?? ""}
                onChange={(e) => save({ investorId: e.target.value })}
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

          <h2 className="panel-title">Progress</h2>
          <ProgressBar value={project.computedProgress} />
          {project.taskCounts.total === 0 ? (
            <label className="field">
              <span>Manual progress (no tasks yet)</span>
              <input
                type="range"
                min={0}
                max={100}
                defaultValue={project.progress}
                onMouseUp={(e) =>
                  save({ progress: Number((e.target as HTMLInputElement).value) })
                }
              />
            </label>
          ) : (
            <p className="hint">
              Computed from tasks: {project.taskCounts.done}/{project.taskCounts.total} done.
            </p>
          )}
        </section>

        <section className="panel">
          <h2 className="panel-title">Crew on this project</h2>
          {project.members.length === 0 && (
            <p className="empty-state">No developers assigned yet.</p>
          )}
          <ul className="member-list">
            {project.members.map((member) => (
              <li key={member.id}>
                <span className="side-avatar">{member.display_name[0]}</span>
                {member.display_name}
                <button
                  className="icon-btn"
                  aria-label={`Remove ${member.display_name}`}
                  onClick={() => removeMember(member.id)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <div className="inline-form">
            <select
              className="input"
              value={addDev}
              onChange={(e) => setAddDev(e.target.value)}
            >
              <option value="">Add developer ...</option>
              {developers
                .filter((dev) => !memberIds.has(dev.id))
                .map((dev) => (
                  <option key={dev.id} value={dev.id}>
                    {dev.display_name}
                  </option>
                ))}
            </select>
            <button className="btn" onClick={addMember} disabled={!addDev}>
              Add
            </button>
          </div>

          <h2 className="panel-title">
            Milestones
            <button className="btn btn-small" onClick={() => setMilestoneOpen(true)}>
              + Add
            </button>
          </h2>
          {milestones.length === 0 && (
            <p className="empty-state">No milestones yet — investors see these.</p>
          )}
          <ul className="milestone-list">
            {milestones.map((m) => (
              <li key={m.id} className={m.done === 1 ? "is-done" : ""}>
                <label className="field-check">
                  <input
                    type="checkbox"
                    checked={m.done === 1}
                    onChange={() => toggleMilestone(m)}
                  />
                  <span>{m.title}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <PromptModal
        open={milestoneOpen}
        title="New milestone"
        label="Milestone title"
        placeholder="MVP shipped to staging"
        confirmLabel="Add milestone"
        onSubmit={addMilestone}
        onCancel={() => setMilestoneOpen(false)}
      />
      <Modal open={aiText !== ""} title={aiTitle} onClose={() => setAiText("")} wide>
        <div className="ai-panel">{aiText}</div>
      </Modal>
      <ConfirmModal
        open={deleteOpen}
        title="Archive project"
        message={`Archive "${project.name}"? It disappears from all panels (data is kept).`}
        confirmLabel="Archive"
        danger
        onConfirm={removeProject}
        onCancel={() => setDeleteOpen(false)}
      />
    </AppShell>
  );
}
