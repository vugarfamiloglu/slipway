// Shared shapes between API routes and client components.

export type Role = "admin" | "developer" | "investor";
export type ProjectStatus = "planning" | "active" | "paused" | "done";
export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskPriority = "low" | "normal" | "high" | "urgent";
export type TargetKind = "git" | "ftp" | "ssh";
export type DeployStatus = "pending" | "running" | "success" | "failed";

export interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  editor: string;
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
  auto_commit: number;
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
  due_date: string | null;
  created_at: string;
  updated_at: string;
  projectName?: string;
  assigneeName?: string | null;
}

export interface WorkSessionRow {
  id: string;
  user_id: string;
  project_id: string;
  started_at: string;
  ended_at: string | null;
  summary: string;
  projectName?: string;
  userName?: string;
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
