import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireAnyUser } from "@/lib/auth";
import { csvResponse, toCsv } from "@/lib/csv";
import {
  deploymentRows,
  investorProgressRows,
  mySessionRows,
  productivityRows,
  projectProgressRows,
} from "@/lib/reports";
import { badRequest, forbidden } from "@/lib/errors";

interface Report {
  headers: string[];
  rows: unknown[][];
}

export async function GET(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireAnyUser();
    const type = req.nextUrl.searchParams.get("type") ?? "";
    const days = Math.min(Number(req.nextUrl.searchParams.get("days") ?? 30) || 30, 365);
    const format = req.nextUrl.searchParams.get("format") ?? "json";

    let report: Report;
    if (type === "productivity") {
      if (session.role !== "admin") throw forbidden();
      report = {
        headers: ["Developer", "Sessions", "Active hours", "Tasks done", "Deploys", "File changes"],
        rows: productivityRows(days),
      };
    } else if (type === "project-progress") {
      if (session.role !== "admin") throw forbidden();
      report = {
        headers: ["Project", "Status", "Progress", "Tasks", "Milestones", "Last deploy"],
        rows: projectProgressRows(),
      };
    } else if (type === "deployments") {
      if (session.role !== "admin") throw forbidden();
      report = {
        headers: ["Project", "Target", "Kind", "Status", "Message", "By", "At"],
        rows: deploymentRows(days),
      };
    } else if (type === "my-sessions") {
      if (session.role === "investor") throw forbidden();
      report = {
        headers: ["Project", "Started", "Ended", "Active hours", "Summary"],
        rows: mySessionRows(session.uid, days),
      };
    } else if (type === "investor-progress") {
      if (session.role !== "investor" && session.role !== "admin") throw forbidden();
      report = {
        headers: ["Project", "Status", "Progress", "Tasks done"],
        rows: investorProgressRows(session.uid),
      };
    } else {
      throw badRequest("Unknown report type");
    }

    if (format === "csv") {
      return csvResponse(`slipway-${type}-${days}d.csv`, toCsv(report.headers, report.rows));
    }
    return ok(report);
  });
}
