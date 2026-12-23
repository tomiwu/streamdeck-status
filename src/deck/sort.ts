import type { BotStatus } from "../status/types.js";

const ACTIVE_STATES: ReadonlySet<string> = new Set(["active", "running"]);

/** Lower rank means more urgent: 0 waiting, 1 active or running, 2 everything else. */
export function urgencyRank(bot: BotStatus): number {
  if (bot.waiting) return 0;
  return ACTIVE_STATES.has(bot.state) ? 1 : 2;
}

function byNameThenId(a: BotStatus, b: BotStatus): number {
  return a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id, "en");
}

/** The bots that need a response from the owner: only waiting bots, sorted by name and then by ID. */
export function actionableBots(bots: readonly BotStatus[]): BotStatus[] {
  return bots.filter((bot) => bot.waiting).sort(byNameThenId);
}
