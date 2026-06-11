import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireAnyUser, requireRole } from "@/lib/auth";
import { getDb, nowIso, uid } from "@/lib/db";
import { listProjectsFor } from "@/lib/queries";
import { oneOf, optString, reqString } from "@/lib/validate";

const STATUSES = ["planning", "active", "paused", "done"] as const;

export async function GET(): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    return ok(listProjectsFor(session));
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const body = await req.json().catch(() => ({}));
    const name = reqString(body.name, "Project name", 200);
    const description = optString(body.description, "", 2000);
    const status = oneOf(body.status ?? "planning", "Status", STATUSES);
    const repoPath = optString(body.repoPath, "", 1000);
    const investorId = optString(body.investorId, "", 100) || null;

    const at = nowIso();
    const id = uid();
    getDb()
      .prepare(
        `INSERT INTO projects (id, name, description, status, repo_path, investor_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, name, description, status, repoPath, investorId, at, at);
    return ok({ id }, 201);
  });
}
