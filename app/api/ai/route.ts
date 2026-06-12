import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chatText } from "@/lib/providers";
import { canAccessProject, getProjectSummary } from "@/lib/queries";
import { mySessionRows, projectProgressRows } from "@/lib/reports";
import { oneOf, optString } from "@/lib/validate";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";

const ACTIONS = [
  "project-summary",
  "investor-report",
  "explain-failure",
  "activity-summary",
] as const;

const SYSTEM =
  "You are Slipway's assistant inside a developer operations console. " +
  "Answer in clear, concise English using short paragraphs and bullet lists. Plain text only.";

function projectContext(projectId: string): string {
  const project = getProjectSummary(projectId);
  if (!project) throw notFound("Project");
  const db = getDb();
  const tasks = db
    .prepare(
      `SELECT title, status, priority FROM tasks
       WHERE project_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 40`
    )
    .all(projectId) as { title: string; status: string; priority: string }[];
  const milestones = db
    .prepare("SELECT title, done FROM milestones WHERE project_id = ?")
    .all(projectId) as { title: string; done: number }[];
  const deploys = db
    .prepare(
      `SELECT status, kind, message, started_at FROM deployments
       WHERE project_id = ? ORDER BY started_at DESC LIMIT 10`
    )
    .all(projectId) as Record<string, unknown>[];
  return [
    `Project: ${project.name} (status ${project.status}, progress ${project.computedProgress}%)`,
    `Description: ${project.description || "(none)"}`,
    `Team: ${project.members.map((m) => m.display_name).join(", ") || "(none)"}`,
    `Tasks (${tasks.length}): ${tasks.map((t) => `[${t.status}/${t.priority}] ${t.title}`).join("; ")}`,
    `Milestones: ${milestones.map((m) => `${m.done ? "done" : "open"}: ${m.title}`).join("; ") || "(none)"}`,
    `Recent deployments: ${deploys.map((d) => `${d.kind} ${d.status} at ${d.started_at}`).join("; ") || "(none)"}`,
  ].join("\n");
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin", "developer"]);
    const body = await req.json().catch(() => ({}));
    const action = oneOf(body.action, "Action", ACTIONS);

    let prompt = "";
    if (action === "project-summary" || action === "investor-report") {
      const projectId = optString(body.projectId, "", 100);
      if (!projectId) throw badRequest("projectId is required");
      if (!canAccessProject(session, projectId)) throw forbidden();
      const context = projectContext(projectId);
      prompt =
        action === "project-summary"
          ? `Write a brief status summary of this project for the engineering team:\n\n${context}`
          : `Write a short, non-technical progress report for an investor. Focus on outcomes, milestones, and what is next:\n\n${context}`;
    } else if (action === "explain-failure") {
      const deploymentId = optString(body.deploymentId, "", 100);
      if (!deploymentId) throw badRequest("deploymentId is required");
      const dep = getDb()
        .prepare("SELECT project_id, kind, log, status FROM deployments WHERE id = ?")
        .get(deploymentId) as
        | { project_id: string; kind: string; log: string; status: string }
        | undefined;
      if (!dep) throw notFound("Deployment");
      if (!canAccessProject(session, dep.project_id)) throw forbidden();
      prompt = `This ${dep.kind} deployment ${dep.status}. Explain the most likely cause and the concrete fix, based on this log:\n\n${dep.log.slice(-6000)}`;
    } else {
      const rows = mySessionRows(session.uid, 7);
      const projects = session.role === "admin" ? projectProgressRows() : [];
      prompt =
        `Summarize this developer's last 7 days of work sessions (project, start, end, active hours, summary):\n` +
        `${JSON.stringify(rows)}\n` +
        (projects.length ? `Project states: ${JSON.stringify(projects)}` : "");
    }

    const text = await chatText(SYSTEM, prompt);
    audit(session, `ai.${action}`, "ai", "", "");
    return ok({ text });
  });
}
