import { describe, expect, test } from "vitest";
import { createSessionToken, verifySessionToken } from "../lib/session";

describe("session tokens", () => {
  test("valid tokens verify and carry the payload", async () => {
    const token = await createSessionToken({
      uid: "u1",
      role: "developer",
      name: "Dev",
      sid: "s1",
    });
    const payload = await verifySessionToken(token);
    expect(payload?.uid).toBe("u1");
    expect(payload?.role).toBe("developer");
    expect(payload?.sid).toBe("s1");
    expect(payload!.exp).toBeGreaterThan(Date.now());
  });

  test("signature tampering is rejected", async () => {
    const token = await createSessionToken({ uid: "u1", role: "admin", name: "A" });
    const [body] = token.split(".");
    expect(await verifySessionToken(`${body}.AAAA`)).toBeNull();
  });

  test("payload tampering is rejected", async () => {
    const token = await createSessionToken({ uid: "u1", role: "investor", name: "I" });
    const [, sig] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ uid: "u1", role: "admin", name: "I", exp: Date.now() + 9999999 })
    )
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
    expect(await verifySessionToken(`${forged}.${sig}`)).toBeNull();
  });

  test("garbage input is rejected", async () => {
    expect(await verifySessionToken("not-a-token")).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
  });
});
