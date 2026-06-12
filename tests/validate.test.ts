import { describe, expect, test } from "vitest";
import { oneOf, optBool, optInt, optString, reqString } from "../lib/validate";
import { ApiError } from "../lib/errors";

describe("validate", () => {
  test("reqString trims and enforces presence", () => {
    expect(reqString("  hello ", "Field")).toBe("hello");
    expect(() => reqString("", "Field")).toThrow(ApiError);
    expect(() => reqString(undefined, "Field")).toThrow(ApiError);
    expect(() => reqString("x".repeat(501), "Field", 500)).toThrow(ApiError);
  });

  test("oneOf only accepts the allowed set", () => {
    expect(oneOf("ssh", "Kind", ["git", "ftp", "ssh"] as const)).toBe("ssh");
    expect(() => oneOf("rsync", "Kind", ["git", "ftp", "ssh"] as const)).toThrow(ApiError);
  });

  test("optInt clamps to range with fallback", () => {
    expect(optInt(undefined, "N", 0, 100, 45)).toBe(45);
    expect(optInt(60, "N", 0, 100, 45)).toBe(60);
    expect(() => optInt(101, "N", 0, 100, 45)).toThrow(ApiError);
    expect(() => optInt(1.5, "N", 0, 100, 45)).toThrow(ApiError);
  });

  test("optBool coerces common encodings", () => {
    expect(optBool(true)).toBe(true);
    expect(optBool("1")).toBe(true);
    expect(optBool("false")).toBe(false);
    expect(optBool(undefined, true)).toBe(true);
  });

  test("optString falls back for non-strings", () => {
    expect(optString(undefined, "fb")).toBe("fb");
    expect(optString(" x ", "fb")).toBe("x");
  });
});
