"use client";

import { useEffect, useRef, useState } from "react";
import { api, timeAgo } from "@/lib/client";
import type { NotificationRow } from "@/lib/types";

const POLL_MS = 15_000;

const KIND_GLYPHS: Record<string, string> = {
  info: "◈",
  task: "☰",
  deploy: "⇪",
  alert: "△",
};

export function NotificationsBell() {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () =>
      api<{ unread: number }>("/api/notifications?count=1")
        .then((data) => setUnread(data.unread))
        .catch(() => undefined);
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    api<NotificationRow[]>("/api/notifications").then(setItems).catch(() => undefined);
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  const markAll = async () => {
    await api("/api/notifications", { method: "PATCH", body: JSON.stringify({}) });
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, read: 1 })));
  };

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button
        className="icon-btn bell-btn"
        aria-label={`Notifications (${unread} unread)`}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && <span className="bell-count">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel">
          <div className="bell-head">
            <span>Notifications</span>
            <button className="btn btn-small" onClick={markAll}>
              Mark all read
            </button>
          </div>
          {items.length === 0 && <p className="empty-state">All quiet on deck.</p>}
          <ul className="bell-list">
            {items.map((item) => (
              <li key={item.id} className={item.read ? "" : "is-unread"}>
                <span className="bell-glyph">{KIND_GLYPHS[item.kind] ?? "◈"}</span>
                <div>
                  <strong>{item.title}</strong>
                  {item.body && <p>{item.body}</p>}
                  <small>{timeAgo(item.created_at)}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
