// Key-value settings store; values are sealed with the AES-256-GCM vault.

import { getDb } from "./db";
import { decryptJson, encryptJson } from "./vault";

export function getSetting(key: string, fallback = ""): string {
  const row = getDb()
    .prepare("SELECT value_enc FROM settings WHERE key = ?")
    .get(key) as { value_enc: string } | undefined;
  if (!row) return fallback;
  try {
    return decryptJson<string>(row.value_enc);
  } catch {
    return fallback;
  }
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value_enc) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value_enc = excluded.value_enc`
    )
    .run(key, encryptJson(value));
}

export const AI_KEYS = {
  provider: "ai.provider",
  openaiKey: "ai.openai_key",
  anthropicKey: "ai.anthropic_key",
  geminiKey: "ai.gemini_key",
  openaiModel: "ai.openai_model",
  anthropicModel: "ai.anthropic_model",
  geminiModel: "ai.gemini_model",
} as const;
