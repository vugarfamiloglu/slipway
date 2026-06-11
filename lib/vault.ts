// AES-256-GCM vault for deploy-target credentials at rest.
// Key source: SLIPWAY_VAULT_KEY env (64 hex chars) or data/.vault-key (generated).

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const KEY_FILE = path.join(process.cwd(), "data", ".vault-key");
const ALGO = "aes-256-gcm";
const IV_BYTES = 12;

let cachedKey: Buffer | null = null;

function getKey(): Buffer {
  if (cachedKey) return cachedKey;
  const fromEnv = process.env.SLIPWAY_VAULT_KEY;
  if (fromEnv && /^[0-9a-f]{64}$/i.test(fromEnv)) {
    cachedKey = Buffer.from(fromEnv, "hex");
    return cachedKey;
  }
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
  if (fs.existsSync(KEY_FILE)) {
    cachedKey = Buffer.from(fs.readFileSync(KEY_FILE, "utf8").trim(), "hex");
    return cachedKey;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, key.toString("hex"), { mode: 0o600 });
  cachedKey = key;
  return key;
}

export function encryptJson(value: unknown): string {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const plain = Buffer.from(JSON.stringify(value), "utf8");
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptJson<T>(payload: string): T {
  const raw = Buffer.from(payload, "base64");
  const iv = raw.subarray(0, IV_BYTES);
  const tag = raw.subarray(IV_BYTES, IV_BYTES + 16);
  const enc = raw.subarray(IV_BYTES + 16);
  const decipher = crypto.createDecipheriv(ALGO, getKey(), iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(enc), decipher.final()]);
  return JSON.parse(plain.toString("utf8")) as T;
}
