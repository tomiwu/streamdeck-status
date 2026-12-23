import type { BotStatus, StatusSnapshot } from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasLists(value: Record<string, unknown>): boolean {
  return [value.bots, value.loops, value.alerts].every(Array.isArray);
}

function isSnapshot(value: unknown): value is StatusSnapshot {
  if (!isRecord(value)) return false;
  return value.version === 1 && typeof value.generatedAt === "string" && hasLists(value);
}

/** An older snapshot has no bot name. Then the name is the ID. */
function withName(bot: Record<string, unknown>): BotStatus {
  const named = typeof bot.name === "string" && bot.name !== "";
  return { ...bot, name: named ? bot.name : bot.id } as BotStatus;
}

/** Parse the text of a `status.json` file. Throw when the text is not a snapshot. */
export function parseSnapshot(text: string): StatusSnapshot {
  const value: unknown = JSON.parse(text);
  if (!isSnapshot(value)) throw new Error("The text is not a version 1 status snapshot.");
  const bots: unknown[] = value.bots;
  return { ...value, bots: bots.filter(isRecord).map(withName) };
}

/** Write a snapshot as the text of a `status.json` file. */
export function serializeSnapshot(snapshot: StatusSnapshot): string {
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}
