"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { TaskBoard } from "@/components/TaskBoard";
import { toast } from "@/components/Toaster";
import { api } from "@/lib/client";
import type { ProjectSummary, TaskRow, UserRow } from "@/lib/types";

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [developers, setDevelopers] = useState<UserRow[]>([]);
  const [filterProject, setFilterProject] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: "",
    title: "",
    details: "",
    assigneeId: "",
    priority: "medium",
    dueDate: "",
    estimatedHours: "",
  });

  const load = useCallback(() => {
    const query = filterProject ? `?projectId=${filterProject}` : "";
    api<TaskRow[]>(`/api/tasks${query}`).then(setTasks).catch(() => undefined);
  }, [filterProject]);

  useEffect(() => {
    load();
    api<ProjectSummary[]>("/api/projects").then(setProjects).catch(() => undefined);
    api<UserRow[]>("/api/users")
      .then((users) => setDevelopers(users.filter((u) => u.role === "developer")))
      .catch(() => undefined);
  }, [load]);

  const create = async () => {
    if (!form.projectId || !form.title.trim()) {
      toast("warn", "Project and title are required");
      return;
    }
    try {
      await api("/api/tasks", { method: "POST", body: JSON.stringify(form) });
      toast("success", "Task created");
      setCreateOpen(false);
      setForm({ ...form, title: "", details: "", dueDate: "" });
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not create task");
    }
  };

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Task Board",
        subtitle: `${tasks.filter((t) => t.status !== "done").length} open`,
        action: (
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            + New task
          </button>
        ),
      }}
    >
      <div className="filter-row">
        <select
          className="input"
          value={filterProject}
          onChange={(e) => setFilterProject(e.target.value)}
        >
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>

      <TaskBoard tasks={tasks} onChanged={load} showAssignee isAdmin developers={developers} />

      <Modal open={createOpen} title="New task" onClose={() => setCreateOpen(false)}>
        <div className="form-grid">
          <label className="field span-2">
            <span>Project</span>
            <select
              className="input"
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            >
              <option value="">Pick a project ...</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field span-2">
            <span>Title</span>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>
          <label className="field span-2">
            <span>Details</span>
            <textarea
              className="input"
              rows={3}
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Assignee</span>
            <select
              className="input"
              value={form.assigneeId}
              onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
            >
              <option value="">Unassigned</option>
              {developers.map((dev) => (
                <option key={dev.id} value={dev.id}>
                  {dev.display_name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Priority</span>
            <select
              className="input"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </label>
          <label className="field">
            <span>Due date</span>
            <input
              className="input"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Estimated hours</span>
            <input
              className="input"
              type="number"
              step="0.5"
              min="0"
              value={form.estimatedHours}
              onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })}
            />
          </label>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => setCreateOpen(false)}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={create}>
            Create task
          </button>
        </div>
      </Modal>
    </AppShell>
  );
}
