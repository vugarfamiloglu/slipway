"use client";

import { useState } from "react";
import { api, timeAgo } from "@/lib/client";
import type { TaskRow, TaskStatus, UserRow } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { TaskDetailModal } from "./TaskDetailModal";
import { toast } from "./Toaster";

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "backlog", label: "Backlog" },
  { status: "todo", label: "To do" },
  { status: "in_progress", label: "In progress" },
  { status: "review", label: "Review" },
  { status: "testing", label: "Testing" },
  { status: "done", label: "Done" },
  { status: "cancelled", label: "Cancelled" },
];

interface Props {
  tasks: TaskRow[];
  onChanged: () => void;
  showAssignee?: boolean;
  isAdmin?: boolean;
  developers?: UserRow[];
}

export function TaskBoard({
  tasks,
  onChanged,
  showAssignee = false,
  isAdmin = false,
  developers = [],
}: Props) {
  const [openTask, setOpenTask] = useState<string | null>(null);

  const move = async (task: TaskRow, status: TaskStatus) => {
    try {
      await api(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      onChanged();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not update task");
    }
  };

  return (
    <div className="board-scroll">
      <div className="board">
        {COLUMNS.map((column) => {
          const items = tasks.filter((task) => task.status === column.status);
          return (
            <section key={column.status} className="board-col">
              <header className="board-col-head">
                <span>{column.label}</span>
                <span className="board-count">{items.length}</span>
              </header>
              {items.length === 0 && <p className="board-empty">—</p>}
              {items.map((task) => (
                <article key={task.id} className={`task-card prio-${task.priority}`}>
                  <div className="task-top">
                    <button className="task-title" onClick={() => setOpenTask(task.id)}>
                      {task.title}
                    </button>
                    <StatusBadge value={task.priority} />
                  </div>
                  {task.details && <p className="task-details">{task.details}</p>}
                  <div className="task-meta">
                    <span>{task.projectName}</span>
                    {showAssignee && <span>{task.assigneeName ?? "Unassigned"}</span>}
                    {task.estimated_hours !== null && (
                      <span>
                        {task.actual_hours ?? 0}/{task.estimated_hours}h
                      </span>
                    )}
                    <span>
                      {task.due_date ? `due ${task.due_date}` : timeAgo(task.updated_at)}
                    </span>
                  </div>
                  <select
                    className="input task-move"
                    value={task.status}
                    aria-label="Move task"
                    onChange={(e) => move(task, e.target.value as TaskStatus)}
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.status} value={c.status}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      <TaskDetailModal
        taskId={openTask}
        isAdmin={isAdmin}
        developers={developers}
        onClose={() => setOpenTask(null)}
        onChanged={onChanged}
      />
    </div>
  );
}
