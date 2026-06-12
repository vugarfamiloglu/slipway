"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/client";

const REPORTS = [
  { type: "productivity", label: "Developer productivity" },
  { type: "project-progress", label: "Project progress" },
  { type: "deployments", label: "Deployment statistics" },
];

interface ReportData {
  headers: string[];
  rows: unknown[][];
}

export default function AdminReportsPage() {
  const [type, setType] = useState("productivity");
  const [days, setDays] = useState(30);
  const [data, setData] = useState<ReportData | null>(null);

  useEffect(() => {
    setData(null);
    api<ReportData>(`/api/reports?type=${type}&days=${days}`)
      .then(setData)
      .catch(() => undefined);
  }, [type, days]);

  return (
    <AppShell
      header={{
        crumb: "COMMAND",
        title: "Reports",
        subtitle: "CSV exports for offline analysis",
        action: (
          <a className="btn btn-primary" href={`/api/reports?type=${type}&days=${days}&format=csv`}>
            ⤓ Download CSV
          </a>
        ),
      }}
    >
      <div className="filter-row filter-row-wide">
        <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
          {REPORTS.map((r) => (
            <option key={r.type} value={r.type}>
              {r.label}
            </option>
          ))}
        </select>
        <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
          <option value={90}>90 days</option>
        </select>
      </div>

      {!data ? (
        <p className="empty-state">Building report ...</p>
      ) : data.rows.length === 0 ? (
        <p className="empty-state">No data in this range.</p>
      ) : (
        <section className="panel">
          <table className="table">
            <thead>
              <tr>
                {data.headers.map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{String(cell ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </AppShell>
  );
}
