"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, timeAgo } from "@/lib/client";
import type { TaskDetail, TaskStatus, UserRow } from "@/lib/types";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";
import { toast } from "./Toaster";

const STATUSES: TaskStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "review",
  "testing",
  "done",
  "cancelled",
];

interface Props {
  taskId: string | null;
  isAdmin: boolean;
  developers?: UserRow[];
  onClose: () => void;
  onChanged: () => void;
}

export function TaskDetailModal({ taskId, isAdmin, developers = [], onClose, onChanged }: Props) {
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [comment, setComment] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    if (!taskId) return;
    api<TaskDetail>(`/api/tasks/${taskId}`).then(setTask).catch(() => undefined);
  }, [taskId]);

  useEffect(() => {
    setTask(null);
    load();
  }, [load]);

  const patch = async (body: Record<string, unknown>) => {
    if (!taskId) return;
    try {
      await api(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify(body) });
      load();
      onChanged();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Update failed");
    }
  };

  const postComment = async () => {
    if (!taskId || !comment.trim()) return;
    await api(`/api/tasks/${taskId}/comments`, {
      method: "POST",
      body: JSON.stringify({ body: comment }),
    });
    setComment("");
    load();
  };

  const upload = async (file: File) => {
    if (!taskId) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/tasks/${taskId}/attachments`, {
      method: "POST",
      body: form,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast("error", data?.error ?? "Upload failed");
      return;
    }
    toast("success", "Attachment uploaded");
    load();
  };

  return (
    <Modal open={taskId !== null} title={task?.title ?? "Task"} onClose={onClose} wide>
      {!task ? (
        <p className="empty-state">Loading task ...</p>
      ) : (
        <>
          {task.details && <p className="task-detail-desc">{task.details}</p>}
          <div className="form-grid">
            <label className="field">
              <span>Status</span>
              <select
                className="input"
                value={task.status}
                onChange={(e) => patch({ status: e.target.value })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            {isAdmin ? (
              <label className="field">
                <span>Assignee</span>
                <select
                  className="input"
                  value={task.assignee_id ?? ""}
                  onChange={(e) => patch({ assigneeId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {developers.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.display_name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="field">
                <span>Priority</span>
                <StatusBadge value={task.priority} />
              </div>
            )}
            <label className="field">
              <span>Estimated hours</span>
              <input
                className="input"
                type="number"
                step="0.5"
                min="0"
                defaultValue={task.estimated_hours ?? ""}
                disabled={!isAdmin}
                onBlur={(e) => isAdmin && patch({ estimatedHours: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Actual hours</span>
              <input
                className="input"
                type="number"
                step="0.5"
                min="0"
                defaultValue={task.actual_hours ?? ""}
                onBlur={(e) => patch({ actualHours: e.target.value })}
              />
            </label>
          </div>

          <h4 className="detail-subhead">Comments</h4>
          <ul className="comment-list">
            {task.comments.length === 0 && <p className="empty-state">No comments yet.</p>}
            {task.comments.map((c) => (
              <li key={c.id}>
                <p>{c.body}</p>
                <small>
                  {c.userName} · {timeAgo(c.created_at)}
                </small>
              </li>
            ))}
          </ul>
          <div className="inline-form">
            <input
              className="input"
              value={comment}
              placeholder="Add a comment ..."
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") postComment();
              }}
            />
            <button className="btn" onClick={postComment} disabled={!comment.trim()}>
              Post
            </button>
          </div>

          <h4 className="detail-subhead">
            Attachments
            <button className="btn btn-small" onClick={() => fileRef.current?.click()}>
              + Upload
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload(file);
                e.target.value = "";
              }}
            />
          </h4>
          <ul className="attachment-list">
            {task.attachments.length === 0 && (
              <p className="empty-state">No attachments (max 10 MB each).</p>
            )}
            {task.attachments.map((a) => (
              <li key={a.id}>
                <a href={`/api/attachments/${a.id}`}>
                  ⤓ {a.filename}
                </a>
                <small>
                  {(a.size / 1024).toFixed(0)} KB · {a.userName ?? ""}
                </small>
              </li>
            ))}
          </ul>

          {task.history.length > 0 && (
            <>
              <h4 className="detail-subhead">History</h4>
              <ul className="history-list">
                {task.history.map((h) => (
                  <li key={h.id}>
                    <code>{h.field}</code> {h.old_value || "—"} → {h.new_value || "—"}
                    <small>
                      {h.userName ?? "system"} · {timeAgo(h.at)}
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
