import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { listContainers, containerAction } from "@/lib/docker";
import { reqString } from "@/lib/validate";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    const { id } = await ctx.params;
    return ok(await listContainers(id));
  });
}

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const container = reqString(body.container, "Container", 200);
    const op = reqString(body.op, "Operation", 20);
    const output = await containerAction(id, container, op);
    if (op !== "logs") audit(session, `docker.${op}`, "server", id, container);
    return ok({ output });
  });
}
