import { getDb, nowIso, uid } from "./db";
import type { SessionPayload } from "./session";

export function audit(
  session: SessionPayload | null,
  action: string,
  entity = "",
  entityId = "",
  details: unknown = ""
): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO audit_logs (id, user_id, user_name, action, entity, entity_id, details, at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        uid(),
        session?.uid ?? null,
        session?.name ?? "",
        action,
        entity,
        entityId,
        typeof details === "string" ? details : JSON.stringify(details),
        nowIso()
      );
  } catch (e) {
    console.error("[slipway:audit]", e);
  }
}
