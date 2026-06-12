// Shared shapes between API routes and client components.

export type Role = "admin" | "developer" | "investor";
export type ProjectStatus = "planning" | "active" | "paused" | "done";
export type TaskStatus =
  | "backlog"
  | "todo"
  | "in_progress"
  | "review"
  | "testing"
  | "done"
  | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TargetKind = "git" | "ftp" | "ssh";
export type DeployStatus = "pending" | "running" | "success" | "failed";
export type ServerKind = "shared" | "vps" | "vds" | "dedicated";

export interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  editor: string;
  email: string;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  progress: number;
  repo_path: string;
  investor_id: string | null;
  team_id: string | null;
  auto_commit: number;
  auto_commit_interval: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectSummary extends ProjectRow {
  computedProgress: number;
  members: { id: string; display_name: string }[];
  taskCounts: { total: number; done: number };
  milestoneCounts: { total: number; done: number };
  lastDeploymentAt: string | null;
  investorName: string | null;
}

export interface TaskRow {
  id: string;
  project_id: string;
  assignee_id: string | null;
  title: string;
  details: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimated_hours: number | null;
  actual_hours: number | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  projectName?: string;
  assigneeName?: string | null;
}

export interface TaskCommentRow {
  id: string;
  task_id: string;
  user_id: string;
  body: string;
  created_at: string;
  userName?: string;
}

export interface TaskHistoryRow {
  id: string;
  task_id: string;
  field: string;
  old_value: string;
  new_value: string;
  at: string;
  userName?: string | null;
}

export interface TaskAttachmentRow {
  id: string;
  task_id: string;
  filename: string;
  size: number;
  created_at: string;
  userName?: string | null;
}

export interface TaskDetail extends TaskRow {
  comments: TaskCommentRow[];
  history: TaskHistoryRow[];
  attachments: TaskAttachmentRow[];
}

export interface WorkSessionRow {
  id: string;
  user_id: string;
  project_id: string;
  started_at: string;
  ended_at: string | null;
  summary: string;
  paused_at: string | null;
  paused_ms: number;
  projectName?: string;
  userName?: string;
}

export interface TeamRow {
  id: string;
  name: string;
  description: string;
  created_at: string;
  members: { id: string; display_name: string }[];
}

export interface ServerRow {
  id: string;
  name: string;
  kind: ServerKind;
  host: string;
  port: number;
  group_id: string | null;
  groupName?: string | null;
  monitor: number;
  online: number;
  created_at: string;
  lastMetric?: ServerMetricRow | null;
}

export interface ServerMetricRow {
  id: string;
  server_id: string;
  cpu: number | null;
  ram: number | null;
  disk: number | null;
  uptime: string;
  online: number;
  at: string;
}

export interface DockerContainer {
  name: string;
  status: string;
  image: string;
}

export interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string;
  read: number;
  created_at: string;
}

export interface AuditRow {
  id: string;
  user_name: string;
  action: string;
  entity: string;
  entity_id: string;
  details: string;
  at: string;
}

export interface DeviceRow {
  id: string;
  user_agent: string;
  ip: string;
  created_at: string;
  last_seen: string;
  current?: boolean;
}

export interface RepoInfo {
  isRepo: boolean;
  branch: string;
  dirtyCount: number;
  remote: string;
  commits: { hash: string; subject: string; author: string; when: string }[];
}

export interface AnalyticsData {
  deploysPerProject: { name: string; total: number; success: number }[];
  successRate: number;
  avgTaskCompletionDays: number | null;
  hoursPerDev: { name: string; totalH: number; activeH: number }[];
  projectCompletionRate: number;
  tasksByStatus: { status: string; count: number }[];
}

export interface FileEventRow {
  id: string;
  project_id: string;
  event: "add" | "change" | "unlink";
  path: string;
  at: string;
  userName?: string | null;
}

export interface NoteRow {
  id: string;
  project_id: string;
  user_id: string;
  body: string;
  created_at: string;
  userName?: string;
}

export interface TargetRow {
  id: string;
  project_id: string;
  kind: TargetKind;
  name: string;
  config: Record<string, unknown>;
  created_at: string;
}

export interface DeploymentRow {
  id: string;
  project_id: string;
  target_id: string;
  kind: TargetKind;
  status: DeployStatus;
  message: string;
  log: string;
  started_at: string;
  finished_at: string | null;
  targetName?: string;
  projectName?: string;
  userName?: string | null;
}

export interface MilestoneRow {
  id: string;
  project_id: string;
  title: string;
  done: number;
  due_date: string | null;
  created_at: string;
}

export interface BadgeData {
  activeSessions: number;
  runningDeploys: number;
}

export interface AdminStats {
  counts: {
    activeProjects: number;
    openTasks: number;
    deploysToday: number;
    eventsToday: number;
  };
  activeSessions: WorkSessionRow[];
  recentDeployments: DeploymentRow[];
  recentEvents: FileEventRow[];
}
