import type { BotStatus } from "../status/types.js";

const ACTIVE_STATES: ReadonlySet<string> = new Set(["active", "running"]);

/** Lower rank means more urgent: 0 waiting, 1 active or running, 2 everything else. */
export function urgencyRank(bot: BotStatus): number {
  if (bot.waiting) return 0;
  return ACTIVE_STATES.has(bot.state) ? 1 : 2;
}

/** Sort bots by urgency. Bots with the same rank keep the order of their IDs. */
export function sortByUrgency(bots: readonly BotStatus[]): BotStatus[] {
  return [...bots].sort((a, b) => urgencyRank(a) - urgencyRank(b) || a.id.localeCompare(b.id));
}
