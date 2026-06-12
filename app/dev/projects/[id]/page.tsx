"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ActivityFeed } from "@/components/ActivityFeed";
import { ConfirmModal } from "@/components/ConfirmModal";
import { DeployLogModal } from "@/components/DeployLogModal";
import { PromptModal } from "@/components/PromptModal";
import { StatusBadge } from "@/components/StatusBadge";
import { TargetForm } from "@/components/TargetForm";
import { toast } from "@/components/Toaster";
import { api, timeAgo } from "@/lib/client";
import type {
  DeploymentRow,
  FileEventRow,
  NoteRow,
  ProjectSummary,
  RepoInfo,
  TargetRow,
} from "@/lib/types";

const ACTIVITY_POLL_MS = 5000;

const KIND_GLYPHS: Record<string, string> = { git: "⎇", ftp: "⇪", ssh: "⌁" };

export default function DevProjectWorkbench() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [events, setEvents] = useState<FileEventRow[]>([]);
  const [deployments, setDeployments] = useState<DeploymentRow[]>([]);
  const [targets, setTargets] = useState<TargetRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [noteText, setNoteText] = useState("");
  const [targetFormOpen, setTargetFormOpen] = useState(false);
  const [gitPrompt, setGitPrompt] = useState<TargetRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TargetRow | null>(null);
  const [liveDeployId, setLiveDeployId] = useState<string | null>(null);

  const [repo, setRepo] = useState<RepoInfo | null>(null);

  const loadStatic = useCallback(() => {
    api<ProjectSummary>(`/api/projects/${id}`).then(setProject).catch(() => undefined);
    api<TargetRow[]>(`/api/targets?projectId=${id}`).then(setTargets).catch(() => undefined);
    api<NoteRow[]>(`/api/projects/${id}/notes`).then(setNotes).catch(() => undefined);
    api<RepoInfo>(`/api/projects/${id}/repo`).then(setRepo).catch(() => undefined);
  }, [id]);

  const loadActivity = useCallback(() => {
    api<{ events: FileEventRow[]; deployments: DeploymentRow[] }>(
      `/api/projects/${id}/activity`
    )
      .then((data) => {
        setEvents(data.events);
        setDeployments(data.deployments);
      })
      .catch(() => undefined);
  }, [id]);

  useEffect(() => {
    loadStatic();
    loadActivity();
    const timer = setInterval(loadActivity, ACTIVITY_POLL_MS);
    return () => clearInterval(timer);
  }, [loadStatic, loadActivity]);

  const launch = async (target: TargetRow, message = "") => {
    try {
      const result = await api<{ deploymentId: string }>("/api/deploy", {
        method: "POST",
        body: JSON.stringify({ targetId: target.id, message }),
      });
      setLiveDeployId(result.deploymentId);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not launch");
    }
  };

  const onDeployClick = (target: TargetRow) => {
    if (target.kind === "git") setGitPrompt(target);
    else launch(target);
  };

  const removeTarget = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    await api(`/api/targets/${target.id}`, { method: "DELETE" });
    toast("info", "Target removed");
    loadStatic();
  };

  const toggleAutoCommit = async () => {
    if (!project) return;
    const next = project.auto_commit !== 1;
    const updated = await api<ProjectSummary>(`/api/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ autoCommit: next }),
    });
    setProject(updated);
    toast("info", next ? "Auto-commit armed — changes push after 45s of quiet" : "Auto-commit off");
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    await api(`/api/projects/${id}/notes`, {
      method: "POST",
      body: JSON.stringify({ body: noteText }),
    });
    setNoteText("");
    loadStatic();
  };

  return (
    <AppShell
      header={{
        crumb: "DECK",
        title: project?.name ?? "Project",
        subtitle: project?.repo_path || "no local folder set",
      }}
    >
      <div className="two-col">
        <section className="panel">
          <h2 className="panel-title">Live activity</h2>
          <ActivityFeed events={events} />
        </section>

        <div className="stack">
          <section className="panel">
            <h2 className="panel-title">
              Launch pads
              <button className="btn btn-small" onClick={() => setTargetFormOpen(true)}>
                + Add target
              </button>
            </h2>
            {targets.length === 0 && (
              <p className="empty-state">
                No deploy targets yet. Add GitHub, FTP hosting, or an SSH server.
              </p>
            )}
            <ul className="target-list">
              {targets.map((target) => (
                <li key={target.id} className="target-item">
                  <span className="target-glyph">{KIND_GLYPHS[target.kind]}</span>
                  <div className="target-info">
                    <strong>{target.name}</strong>
                    <small>
                      {target.kind === "git"
                        ? `branch ${String(target.config.branch ?? "main")}`
                        : `${String(target.config.host ?? "")} → ${String(
                            target.config.remoteDir ?? "~"
                          )}`}
                    </small>
                  </div>
                  <button className="btn btn-primary btn-small" onClick={() => onDeployClick(target)}>
                    Launch
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={`Delete ${target.name}`}
                    onClick={() => setDeleteTarget(target)}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            {targets.some((t) => t.kind === "git") && (
              <div className="auto-commit">
                <label className="field-check">
                  <input
                    type="checkbox"
                    checked={project?.auto_commit === 1}
                    onChange={toggleAutoCommit}
                  />
                  <span>
                    Auto-commit &amp; push while on watch
                    <small>fires after a quiet period following the last change</small>
                  </span>
                </label>
                {project?.auto_commit === 1 && (
                  <select
                    className="input auto-commit-interval"
                    value={project.auto_commit_interval ?? 45}
                    onChange={async (e) => {
                      const updated = await api<ProjectSummary>(`/api/projects/${id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ autoCommitInterval: Number(e.target.value) }),
                      });
                      setProject(updated);
                    }}
                  >
                    <option value={30}>30s quiet</option>
                    <option value={45}>45s quiet</option>
                    <option value={120}>2m quiet</option>
                    <option value={300}>5m quiet</option>
                  </select>
                )}
              </div>
            )}
          </section>

          <section className="panel">
            <h2 className="panel-title">Repository</h2>
            {!repo?.isRepo ? (
              <p className="empty-state">
                No git repository in the project folder yet — the first git launch runs git init.
              </p>
            ) : (
              <>
                <p className="repo-line">
                  <span className="kind-chip">⎇ {repo.branch}</span>
                  {repo.dirtyCount > 0 ? (
                    <span className="badge badge-review">{repo.dirtyCount} uncommitted</span>
                  ) : (
                    <span className="badge badge-success">clean</span>
                  )}
                  {repo.remote && <code className="repo-remote">{repo.remote}</code>}
                </p>
                <ul className="commit-list">
                  {repo.commits.map((commit) => (
                    <li key={commit.hash}>
                      <code>{commit.hash}</code> {commit.subject}
                      <small>
                        {commit.author} · {commit.when}
                      </small>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="panel">
            <h2 className="panel-title">Recent launches</h2>
            {deployments.length === 0 && <p className="empty-state">No launches yet.</p>}
            <ul className="deploy-list">
              {deployments.map((d) => (
                <li key={d.id} className="deploy-item">
                  <StatusBadge value={d.status} />
                  <span className="deploy-target">{d.targetName}</span>
                  <span className="deploy-when">{timeAgo(d.started_at)}</span>
                  <button className="btn btn-small" onClick={() => setLiveDeployId(d.id)}>
                    Log
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2 className="panel-title">Notes</h2>
            <div className="inline-form">
              <input
                className="input"
                value={noteText}
                placeholder="Leave a note for the team ..."
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addNote();
                }}
              />
              <button className="btn" onClick={addNote} disabled={!noteText.trim()}>
                Post
              </button>
            </div>
            <ul className="note-list">
              {notes.map((note) => (
                <li key={note.id}>
                  <p>{note.body}</p>
                  <small>
                    {note.userName} · {timeAgo(note.created_at)}
                  </small>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <TargetForm
        open={targetFormOpen}
        projectId={id}
        onClose={() => setTargetFormOpen(false)}
        onCreated={loadStatic}
      />
      <PromptModal
        open={gitPrompt !== null}
        title={`Launch — ${gitPrompt?.name ?? ""}`}
        label="Commit message"
        placeholder="feat: describe what changed"
        confirmLabel="Commit & push"
        onSubmit={(message) => {
          const target = gitPrompt;
          setGitPrompt(null);
          if (target) launch(target, message);
        }}
        onCancel={() => setGitPrompt(null)}
      />
      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete deploy target"
        message={`Delete "${deleteTarget?.name ?? ""}"? Stored credentials are removed with it.`}
        confirmLabel="Delete"
        danger
        onConfirm={removeTarget}
        onCancel={() => setDeleteTarget(null)}
      />
      <DeployLogModal
        deploymentId={liveDeployId}
        onClose={() => setLiveDeployId(null)}
        onRollback={(newId) => setLiveDeployId(newId)}
      />
    </AppShell>
  );
}
