"use client";

import { timeAgo } from "@/lib/client";
import type { FileEventRow } from "@/lib/types";

const EVENT_GLYPHS: Record<string, string> = {
  add: "＋",
  change: "Δ",
  unlink: "−",
};

interface Props {
  events: FileEventRow[];
  showProject?: boolean;
  emptyText?: string;
}

export function ActivityFeed({
  events,
  emptyText = "No file activity yet — start a session and edit your project in any editor.",
}: Props) {
  if (events.length === 0) {
    return <p className="empty-state">{emptyText}</p>;
  }
  return (
    <ul className="feed">
      {events.map((event) => (
        <li key={event.id} className={`feed-item feed-${event.event}`}>
          <span className="feed-glyph">{EVENT_GLYPHS[event.event]}</span>
          <code className="feed-path">{event.path}</code>
          <span className="feed-meta">
            {event.userName ? `${event.userName} · ` : ""}
            {timeAgo(event.at)}
          </span>
        </li>
      ))}
    </ul>
  );
}
