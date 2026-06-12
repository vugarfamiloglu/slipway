import { beforeAll, describe, expect, test } from "vitest";
import crypto from "node:crypto";

beforeAll(() => {
  process.env.SLIPWAY_VAULT_KEY = crypto.randomBytes(32).toString("hex");
});

describe("vault", () => {
  test("round-trips objects through AES-256-GCM", async () => {
    const { encryptJson, decryptJson } = await import("../lib/vault");
    const secret = { host: "vps.example.com", password: "p@ss word'", port: 22 };
    const sealed = encryptJson(secret);
    expect(sealed).not.toContain("vps.example.com");
    expect(decryptJson(sealed)).toEqual(secret);
  });

  test("tampered payloads fail authentication", async () => {
    const { encryptJson, decryptJson } = await import("../lib/vault");
    const sealed = encryptJson({ a: 1 });
    const raw = Buffer.from(sealed, "base64");
    raw[raw.length - 1] ^= 0xff;
    expect(() => decryptJson(raw.toString("base64"))).toThrow();
  });
});
