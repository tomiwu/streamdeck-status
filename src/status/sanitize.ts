import { redact } from "../redaction.js";

/** Copy a JSON value. Run every string in it through `redact`. */
export function redactDeep<T>(value: T): T {
  return redactUnknown(value) as T;
}

function redactUnknown(value: unknown): unknown {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map(redactUnknown);
  if (typeof value === "object" && value !== null) return redactEntries(value);
  return value;
}

function redactEntries(value: object): Record<string, unknown> {
  const entries = Object.entries(value).map(([key, item]) => [redact(key), redactUnknown(item)]);
  return Object.fromEntries(entries);
}
