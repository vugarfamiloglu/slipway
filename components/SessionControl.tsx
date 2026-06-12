"use client";

import { useEffect, useState } from "react";
import { api, formatElapsed } from "@/lib/client";
import type { ProjectSummary, WorkSessionRow } from "@/lib/types";
import { toast } from "./Toaster";
import { PromptModal } from "./PromptModal";

interface Props {
  onChanged?: () => void;
}

export function SessionControl({ onChanged }: Props) {
  const [current, setCurrent] = useState<WorkSessionRow | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selected, setSelected] = useState("");
  const [elapsed, setElapsed] = useState("00:00:00");
  const [stopOpen, setStopOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api<WorkSessionRow | null>("/api/sessions?current=1")
      .then(setCurrent)
      .catch(() => undefined);
    api<ProjectSummary[]>("/api/projects")
      .then((list) => {
        setProjects(list);
        setSelected((prev) => prev || list[0]?.id || "");
      })
      .catch(() => undefined);
  };

  useEffect(load, []);

  useEffect(() => {
    if (!current) return;
    const tick = () => setElapsed(formatElapsed(current.started_at));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [current]);

  const start = async () => {
    if (!selected) {
      toast("warn", "Pick a project first");
      return;
    }
    setBusy(true);
    try {
      const result = await api<{ watching: boolean; watchError: string | null }>(
        "/api/sessions",
        { method: "POST", body: JSON.stringify({ projectId: selected }) }
      );
      if (result.watching) {
        toast("success", "On watch — file changes are now being tracked");
      } else {
        toast("warn", `Session started, but watcher failed: ${result.watchError}`);
      }
      load();
      onChanged?.();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not start session");
    } finally {
      setBusy(false);
    }
  };

  const pauseResume = async () => {
    if (!current) return;
    const endpoint = current.paused_at ? "/api/sessions/resume" : "/api/sessions/pause";
    try {
      await api(endpoint, { method: "POST" });
      toast("info", current.paused_at ? "Back on watch" : "Watch paused");
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not update session");
    }
  };

  const stop = async (summary: string) => {
    setStopOpen(false);
    setBusy(true);
    try {
      await api("/api/sessions/stop", {
        method: "POST",
        body: JSON.stringify({ summary }),
      });
      toast("info", "Watch ended — session logged");
      setCurrent(null);
      load();
      onChanged?.();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not stop session");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`session-card${current ? " is-live" : ""}`}>
      {current ? (
        <>
          <div className="session-live-row">
            <span className={`live-dot${current.paused_at ? " is-paused" : ""}`} />
            <span className="session-project">{current.projectName}</span>
            <span className="session-timer">{elapsed}</span>
            {current.paused_at && <span className="badge badge-paused">Paused</span>}
          </div>
          <div className="session-actions">
            <button className="btn" disabled={busy} onClick={pauseResume}>
              {current.paused_at ? "▶ Resume" : "❚❚ Pause"}
            </button>
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => setStopOpen(true)}
            >
              ■ Stop watch
            </button>
          </div>
        </>
      ) : (
        <>
          <label className="field session-pick">
            <span>Project</span>
            <select
              className="input"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              {projects.length === 0 && <option value="">No projects assigned</option>}
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary" disabled={busy || !selected} onClick={start}>
            ▶ Start watch
          </button>
        </>
      )}

      <PromptModal
        open={stopOpen}
        title="End of watch"
        label="What did you get done? (shown to admin)"
        multiline
        confirmLabel="Stop session"
        onSubmit={stop}
        onCancel={() => setStopOpen(false)}
      />
    </div>
  );
}
