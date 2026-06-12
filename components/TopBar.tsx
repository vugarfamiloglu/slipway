"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import type { BadgeData } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationsBell } from "./NotificationsBell";

export interface TopBarHeader {
  crumb?: string;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  hideBadge?: boolean;
}

const DEFAULTS: [string, TopBarHeader][] = [
  ["/admin/projects", { crumb: "COMMAND", title: "Projects" }],
  ["/admin/tasks", { crumb: "COMMAND", title: "Task Board" }],
  ["/admin/teams", { crumb: "COMMAND", title: "Teams" }],
  ["/admin/users", { crumb: "COMMAND", title: "Crew" }],
  ["/admin/servers", { crumb: "COMMAND", title: "Servers" }],
  ["/admin/analytics", { crumb: "COMMAND", title: "Analytics" }],
  ["/admin/reports", { crumb: "COMMAND", title: "Reports" }],
  ["/admin/audit", { crumb: "COMMAND", title: "Audit Log" }],
  ["/admin/settings", { crumb: "COMMAND", title: "Settings" }],
  ["/admin", { crumb: "COMMAND", title: "Operations Overview" }],
  ["/dev/projects", { crumb: "DECK", title: "Project Workbench" }],
  ["/dev", { crumb: "DECK", title: "My Watch" }],
  ["/investor", { crumb: "PORTFOLIO", title: "Fleet Overview" }],
  ["/devices", { crumb: "ACCOUNT", title: "Devices" }],
];

export function deriveHeader(path: string): TopBarHeader {
  const match = DEFAULTS.find(([prefix]) => path.startsWith(prefix));
  return match ? match[1] : { crumb: "SLIPWAY", title: "Console" };
}

const BADGE_POLL_MS = 10_000;

export function TopBar({ header, path }: { header?: TopBarHeader; path: string }) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [badge, setBadge] = useState<BadgeData | null>(null);
  const resolved = { ...deriveHeader(path), ...header };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api<BadgeData>("/api/stats/badge")
        .then((data) => {
          if (!stop) setBadge(data);
        })
        .catch(() => undefined);
    load();
    const timer = setInterval(load, BADGE_POLL_MS);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  const launching = (badge?.runningDeploys ?? 0) > 0;
  const badgeText = launching
    ? `LAUNCHING · ${badge?.runningDeploys}`
    : `ON WATCH · ${badge?.activeSessions ?? 0}`;

  return (
    <header className={`topbar${scrolled ? " is-scrolled" : ""}`}>
      <div className="topbar-left">
        <span className="page-mark">
          <BrandMark size={32} />
        </span>
        <span className="topbar-chevron">›</span>
        <span className="topbar-crumb">{resolved.crumb}</span>
        <div className="topbar-titles">
          <span className="topbar-title">{resolved.title}</span>
          {resolved.subtitle && (
            <span className="topbar-subtitle">{resolved.subtitle}</span>
          )}
        </div>
      </div>

      {!resolved.hideBadge && (
        <div
          className={`live-badge${launching ? " live-badge-alert" : ""}`}
          title={launching ? "Deployments in flight" : "Developers currently on watch"}
        >
          <span className="live-dot" />
          {badgeText}
        </div>
      )}

      <div className="topbar-right">
        {resolved.action}
        <NotificationsBell />
        <ThemeToggle />
        <button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="M16 17l5-5-5-5M21 12H9" />
          </svg>
        </button>
      </div>
    </header>
  );
}
