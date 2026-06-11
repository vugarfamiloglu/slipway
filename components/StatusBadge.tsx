const LABELS: Record<string, string> = {
  planning: "Planning",
  active: "Active",
  paused: "Paused",
  done: "Done",
  todo: "To do",
  in_progress: "In progress",
  review: "Review",
  pending: "Pending",
  running: "Running",
  success: "Success",
  failed: "Failed",
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`badge badge-${value}`}>{LABELS[value] ?? value}</span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="progress-fill" style={{ width: `${clamped}%` }} />
      <span className="progress-label">{clamped}%</span>
    </div>
  );
}
