// Edge-safe session tokens: HMAC-SHA256 signed payloads via Web Crypto.
// Used by both the Node runtime (login route) and the Edge middleware.

export const COOKIE_NAME = "slipway_session";
const DEFAULT_SECRET = "slipway-local-dev-secret-change-me";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type Role = "admin" | "developer" | "investor";

export interface SessionPayload {
  uid: string;
  role: Role;
  name: string;
  sid?: string;
  exp: number;
}

const encoder = new TextEncoder();

function getSecret(): string {
  return process.env.SESSION_SECRET || DEFAULT_SECRET;
}

async function getKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64Url(value: string): Uint8Array {
  const b64 =
    value.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (value.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function createSessionToken(
  payload: Omit<SessionPayload, "exp">
): Promise<string> {
  const full: SessionPayload = { ...payload, exp: Date.now() + SESSION_TTL_MS };
  const body = toB64Url(encoder.encode(JSON.stringify(full)));
  const sig = await crypto.subtle.sign("HMAC", await getKey(), encoder.encode(body));
  return `${body}.${toB64Url(new Uint8Array(sig))}`;
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  let valid = false;
  try {
    valid = await crypto.subtle.verify(
      "HMAC",
      await getKey(),
      fromB64Url(sig) as BufferSource,
      encoder.encode(body)
    );
  } catch {
    return null;
  }
  if (!valid) return null;
  try {
    const payload = JSON.parse(
      new TextDecoder().decode(fromB64Url(body))
    ) as SessionPayload;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
