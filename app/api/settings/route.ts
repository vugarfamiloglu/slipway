import { NextRequest } from "next/server";
import { handle, ok } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { AI_KEYS, getSetting, setSetting } from "@/lib/settings";
import { oneOf, optString } from "@/lib/validate";
import { audit } from "@/lib/audit";

const PROVIDERS = ["", "openai", "anthropic", "gemini"] as const;

function mask(value: string): string {
  return value ? "********" : "";
}

export async function GET(): Promise<Response> {
  return handle(async () => {
    await requireRole(["admin"]);
    return ok({
      provider: getSetting(AI_KEYS.provider, ""),
      openaiKey: mask(getSetting(AI_KEYS.openaiKey)),
      anthropicKey: mask(getSetting(AI_KEYS.anthropicKey)),
      geminiKey: mask(getSetting(AI_KEYS.geminiKey)),
      openaiModel: getSetting(AI_KEYS.openaiModel, ""),
      anthropicModel: getSetting(AI_KEYS.anthropicModel, ""),
      geminiModel: getSetting(AI_KEYS.geminiModel, ""),
      smtpConfigured: Boolean(process.env.SMTP_HOST),
    });
  });
}

function saveKeyIfChanged(key: string, value: string): void {
  if (value && value !== "********") setSetting(key, value);
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(async () => {
    const session = await requireRole(["admin"]);
    const body = await req.json().catch(() => ({}));
    const provider = oneOf(body.provider ?? "", "Provider", PROVIDERS);
    setSetting(AI_KEYS.provider, provider);
    saveKeyIfChanged(AI_KEYS.openaiKey, optString(body.openaiKey, "", 300));
    saveKeyIfChanged(AI_KEYS.anthropicKey, optString(body.anthropicKey, "", 300));
    saveKeyIfChanged(AI_KEYS.geminiKey, optString(body.geminiKey, "", 300));
    setSetting(AI_KEYS.openaiModel, optString(body.openaiModel, "", 100));
    setSetting(AI_KEYS.anthropicModel, optString(body.anthropicModel, "", 100));
    setSetting(AI_KEYS.geminiModel, optString(body.geminiModel, "", 100));
    audit(session, "settings.update", "settings", "ai", provider);
    return ok({ saved: true });
  });
}
