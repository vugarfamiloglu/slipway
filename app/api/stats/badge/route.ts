import { handle, ok } from "@/lib/api";
import { requireAnyUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(): Promise<Response> {
  return handle(async () => {
    await requireAnyUser();
    const db = getDb();
    const sessions = db
      .prepare("SELECT COUNT(*) AS c FROM work_sessions WHERE ended_at IS NULL")
      .get() as { c: number };
    const deploys = db
      .prepare(
        "SELECT COUNT(*) AS c FROM deployments WHERE status IN ('pending','running')"
      )
      .get() as { c: number };
    return ok({ activeSessions: sessions.c, runningDeploys: deploys.c });
  });
}
