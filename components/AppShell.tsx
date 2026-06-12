"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/client";
import type { Role, UserRow } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { TopBar, type TopBarHeader } from "./TopBar";

interface Props {
  children: ReactNode;
  header?: TopBarHeader;
}

interface NavItem {
  href: string;
  glyph: string;
  label: string;
}

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { href: "/admin", glyph: "◈", label: "Overview" },
    { href: "/admin/projects", glyph: "▣", label: "Projects" },
    { href: "/admin/tasks", glyph: "☰", label: "Task Board" },
    { href: "/admin/teams", glyph: "⌗", label: "Teams" },
    { href: "/admin/users", glyph: "◉", label: "Crew" },
    { href: "/admin/servers", glyph: "⌁", label: "Servers" },
    { href: "/admin/analytics", glyph: "∿", label: "Analytics" },
    { href: "/admin/reports", glyph: "≡", label: "Reports" },
    { href: "/admin/audit", glyph: "¶", label: "Audit Log" },
    { href: "/admin/settings", glyph: "⚙", label: "Settings" },
  ],
  developer: [
    { href: "/dev", glyph: "◈", label: "My Watch" },
    { href: "/devices", glyph: "▤", label: "Devices" },
  ],
  investor: [
    { href: "/investor", glyph: "◈", label: "Portfolio" },
    { href: "/devices", glyph: "▤", label: "Devices" },
  ],
};

export function AppShell({ children, header }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserRow | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    api<UserRow>("/api/me")
      .then((me) => {
        setUser(me);
        if (me.role === "developer") {
          api<{ id: string; name: string }[]>("/api/projects")
            .then((list) => setProjects(list.slice(0, 6)))
            .catch(() => undefined);
        }
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const navItems = user ? NAV[user.role] : [];
  const isActive = (href: string) =>
    href === pathname || (href !== "/admin" && href !== "/dev" && pathname.startsWith(href));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <BrandMark size={36} />
          <span className="brand-word">
            Slipway
            <small>developer console</small>
          </span>
        </Link>

        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`side-link${isActive(item.href) ? " is-active" : ""}`}
            >
              <span className="side-glyph">{item.glyph}</span>
              {item.label}
            </Link>
          ))}
          {user?.role === "developer" && projects.length > 0 && (
            <div className="side-section">
              <span className="side-section-label">Projects</span>
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/dev/projects/${project.id}`}
                  className={`side-link side-link-sub${
                    pathname === `/dev/projects/${project.id}` ? " is-active" : ""
                  }`}
                >
                  <span className="side-glyph">▸</span>
                  {project.name}
                </Link>
              ))}
            </div>
          )}
        </nav>

        <div className="side-foot">
          {user && (
            <div className="side-user">
              <span className="side-avatar">{user.display_name[0]?.toUpperCase()}</span>
              <span>
                {user.display_name}
                <small>{user.role}</small>
              </span>
            </div>
          )}
          <span className="side-tagline">build ashore · launch anywhere</span>
        </div>
      </aside>

      <TopBar header={header} path={pathname} />
      <main className="workbench">{children}</main>
    </div>
  );
}
