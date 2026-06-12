// Single dispatcher over the three supported AI providers. Keys live in the
// encrypted settings store, never in code or plain DB columns.

import { AI_KEYS, getSetting } from "../settings";
import { badRequest } from "../errors";
import { openaiChat } from "./openai";
import { anthropicChat } from "./anthropic";
import { geminiChat } from "./gemini";

const DEFAULT_MODELS: Record<string, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-haiku-4-5-20251001",
  gemini: "gemini-2.0-flash",
};

export function activeProvider(): string {
  return getSetting(AI_KEYS.provider, "");
}

export async function chatText(system: string, prompt: string): Promise<string> {
  const provider = activeProvider();
  if (!provider) {
    throw badRequest("AI assistant is not configured — add a provider key in Settings");
  }
  if (provider === "openai") {
    const key = getSetting(AI_KEYS.openaiKey);
    if (!key) throw badRequest("OpenAI key missing in Settings");
    return openaiChat(key, getSetting(AI_KEYS.openaiModel, DEFAULT_MODELS.openai), system, prompt);
  }
  if (provider === "anthropic") {
    const key = getSetting(AI_KEYS.anthropicKey);
    if (!key) throw badRequest("Anthropic key missing in Settings");
    return anthropicChat(
      key,
      getSetting(AI_KEYS.anthropicModel, DEFAULT_MODELS.anthropic),
      system,
      prompt
    );
  }
  if (provider === "gemini") {
    const key = getSetting(AI_KEYS.geminiKey);
    if (!key) throw badRequest("Gemini key missing in Settings");
    return geminiChat(key, getSetting(AI_KEYS.geminiModel, DEFAULT_MODELS.gemini), system, prompt);
  }
  throw badRequest(`Unknown AI provider: ${provider}`);
}
