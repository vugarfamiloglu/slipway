"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Modal } from "@/components/Modal";
import { PasswordInput } from "@/components/PasswordInput";
import { PromptModal } from "@/components/PromptModal";
import { toast } from "@/components/Toaster";
import { api, timeAgo } from "@/lib/client";
import type { UserRow } from "@/lib/types";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [form, setForm] = useState({
    username: "",
    displayName: "",
    role: "developer",
    passcode: "",
    editor: "",
    email: "",
  });

  const load = useCallback(() => {
    api<UserRow[]>("/api/users").then(setUsers).catch(() => undefined);
  }, []);

  useEffect(load, [load]);

  const create = async () => {
    try {
      await api("/api/users", { method: "POST", body: JSON.stringify(form) });
      toast("success", `Welcome aboard, ${form.displayName}`);
      setCreateOpen(false);
      setForm({ username: "", displayName: "", role: "developer", passcode: "", editor: "", email: "" });
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not create user");
    }
  };

  const resetPasscode = async (passcode: string) => {
    const target = resetTarget;
    setResetTarget(null);
    if (!target || !passcode) return;
    try {
      await api(`/api/users/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ passcode }),
      });
      toast("success", `Passcode reset for ${target.display_name}`);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not reset passcode");
    }
  };

  const remove = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    try {
      await api(`/api/users/${target.id}`, { method: "DELETE" });
      toast("info", `${target.display_name} removed from the crew`);
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not remove user");
    }
  };

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Crew",
        subtitle: `${users.length} aboard`,
        action: (
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            + Add member
          </button>
        ),
      }}
    >
      <table className="table">
        <thead>
          <tr>
            <th>Member</th>
            <th>Username</th>
            <th>Role</th>
            <th>Editor</th>
            <th>Joined</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>
                <span className="side-avatar">{user.display_name[0]}</span>{" "}
                {user.display_name}
              </td>
              <td>
                <code>{user.username}</code>
              </td>
              <td>
                <span className={`badge badge-role-${user.role}`}>{user.role}</span>
              </td>
              <td>{user.editor || "—"}</td>
              <td>{timeAgo(user.created_at)}</td>
              <td className="table-actions">
                <button className="btn btn-small" onClick={() => setResetTarget(user)}>
                  Reset passcode
                </button>
                <button
                  className="btn btn-small btn-danger"
                  onClick={() => setDeleteTarget(user)}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal open={createOpen} title="Add crew member" onClose={() => setCreateOpen(false)}>
        <div className="form-grid">
          <label className="field">
            <span>Username</span>
            <input
              className="input"
              value={form.username}
              autoComplete="off"
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Display name</span>
            <input
              className="input"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Role</span>
            <select
              className="input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="developer">Developer</option>
              <option value="investor">Investor</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label className="field">
            <span>Editor (info only)</span>
            <input
              className="input"
              value={form.editor}
              placeholder="VS Code, Cursor, Sublime ..."
              onChange={(e) => setForm({ ...form, editor: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Email (for notifications)</span>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Passcode</span>
            <PasswordInput
              value={form.passcode}
              autoComplete="new-password"
              onChange={(v) => setForm({ ...form, passcode: v })}
            />
          </label>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => setCreateOpen(false)}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!form.username || !form.displayName || !form.passcode}
            onClick={create}
          >
            Add member
          </button>
        </div>
      </Modal>

      <PromptModal
        open={resetTarget !== null}
        title={`Reset passcode — ${resetTarget?.display_name ?? ""}`}
        label="New passcode"
        password
        confirmLabel="Reset"
        onSubmit={resetPasscode}
        onCancel={() => setResetTarget(null)}
      />
      <ConfirmModal
        open={deleteTarget !== null}
        title="Remove crew member"
        message={`Remove ${deleteTarget?.display_name ?? ""} from the crew? They lose access immediately.`}
        confirmLabel="Remove"
        danger
        onConfirm={remove}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
