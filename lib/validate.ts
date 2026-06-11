import { badRequest } from "./errors";

export function reqString(value: unknown, name: string, max = 500): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw badRequest(`${name} is required`);
  }
  if (value.length > max) throw badRequest(`${name} is too long (max ${max})`);
  return value.trim();
}

export function optString(value: unknown, fallback = "", max = 5000): string {
  if (typeof value !== "string") return fallback;
  if (value.length > max) throw badRequest(`Value is too long (max ${max})`);
  return value.trim();
}

export function oneOf<T extends string>(
  value: unknown,
  name: string,
  allowed: readonly T[]
): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw badRequest(`${name} must be one of: ${allowed.join(", ")}`);
  }
  return value as T;
}

export function optInt(
  value: unknown,
  name: string,
  min: number,
  max: number,
  fallback: number
): number {
  if (value === undefined || value === null || value === "") return fallback;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw badRequest(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function optBool(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1" || value === "true") return true;
  if (value === 0 || value === "0" || value === "false") return false;
  return fallback;
}
