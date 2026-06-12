"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PromptModal } from "@/components/PromptModal";
import { toast } from "@/components/Toaster";
import { api } from "@/lib/client";
import type { TeamRow, UserRow } from "@/lib/types";

export default function AdminTeamsPage() {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [developers, setDevelopers] = useState<UserRow[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeamRow | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    api<TeamRow[]>("/api/teams").then(setTeams).catch(() => undefined);
    api<UserRow[]>("/api/users")
      .then((users) => setDevelopers(users.filter((u) => u.role === "developer")))
      .catch(() => undefined);
  }, []);

  useEffect(load, [load]);

  const create = async (name: string) => {
    setCreateOpen(false);
    if (!name) return;
    await api("/api/teams", { method: "POST", body: JSON.stringify({ name }) });
    toast("success", "Team created");
    load();
  };

  const addMember = async (teamId: string) => {
    const userId = pick[teamId];
    if (!userId) return;
    try {
      await api(`/api/teams/${teamId}`, {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setPick((prev) => ({ ...prev, [teamId]: "" }));
      load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Could not add member");
    }
  };

  const removeMember = async (teamId: string, userId: string) => {
    await api(`/api/teams/${teamId}?userId=${userId}`, { method: "DELETE" });
    load();
  };

  const removeTeam = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    await api(`/api/teams/${target.id}`, { method: "DELETE" });
    toast("info", "Team disbanded");
    load();
  };

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Teams",
        subtitle: `${teams.length} crew${teams.length === 1 ? "" : "s"}`,
        action: (
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            + New team
          </button>
        ),
      }}
    >
      {teams.length === 0 && (
        <p className="empty-state">No teams yet — group developers into crews.</p>
      )}
      <div className="card-grid">
        {teams.map((team) => (
          <section key={team.id} className="panel">
            <h2 className="panel-title">
              {team.name}
              <button className="btn btn-small btn-danger" onClick={() => setDeleteTarget(team)}>
                Disband
              </button>
            </h2>
            <ul className="member-list">
              {team.members.length === 0 && <p className="empty-state">Empty team.</p>}
              {team.members.map((member) => (
                <li key={member.id}>
                  <span className="side-avatar">{member.display_name[0]}</span>
                  {member.display_name}
                  <button
                    className="icon-btn"
                    aria-label={`Remove ${member.display_name}`}
                    onClick={() => removeMember(team.id, member.id)}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            <div className="inline-form">
              <select
                className="input"
                value={pick[team.id] ?? ""}
                onChange={(e) => setPick((prev) => ({ ...prev, [team.id]: e.target.value }))}
              >
                <option value="">Add developer ...</option>
                {developers
                  .filter((dev) => !team.members.some((m) => m.id === dev.id))
                  .map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.display_name}
                    </option>
                  ))}
              </select>
              <button className="btn" onClick={() => addMember(team.id)} disabled={!pick[team.id]}>
                Add
              </button>
            </div>
          </section>
        ))}
      </div>

      <PromptModal
        open={createOpen}
        title="New team"
        label="Team name"
        placeholder="Frontend crew"
        confirmLabel="Create"
        onSubmit={create}
        onCancel={() => setCreateOpen(false)}
      />
      <ConfirmModal
        open={deleteTarget !== null}
        title="Disband team"
        message={`Disband "${deleteTarget?.name ?? ""}"? Members stay, the grouping is removed.`}
        confirmLabel="Disband"
        danger
        onConfirm={removeTeam}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
