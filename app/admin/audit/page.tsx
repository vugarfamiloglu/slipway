"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { api, timeAgo } from "@/lib/client";
import type { AuditRow } from "@/lib/types";

export default function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      api<AuditRow[]>(`/api/audit?q=${encodeURIComponent(q)}`)
        .then(setRows)
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Audit Log",
        subtitle: "who did what, when",
      }}
    >
      <div className="filter-row">
        <input
          className="input"
          value={q}
          placeholder="Filter by action, user, entity ..."
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {rows.length === 0 ? (
        <p className="empty-state">No audit entries match.</p>
      ) : (
        <section className="panel">
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td title={row.at}>{timeAgo(row.at)}</td>
                  <td>{row.user_name || "—"}</td>
                  <td>
                    <code>{row.action}</code>
                  </td>
                  <td>{row.entity}</td>
                  <td className="audit-details">{row.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </AppShell>
  );
}
