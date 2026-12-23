import type { BotStatus } from "../status/types.js";

const ACTIVE_STATES: ReadonlySet<string> = new Set(["active", "running"]);

/** True when the bot does not wait and its state is active or running. */
export function isActiveBot(bot: BotStatus): boolean {
  return !bot.waiting && ACTIVE_STATES.has(bot.state);
}

function byNameThenId(a: BotStatus, b: BotStatus): number {
  return a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id, "en");
}

/** The bots that need a response from the owner: only waiting bots, sorted by name and then by ID. */
export function actionableBots(bots: readonly BotStatus[]): BotStatus[] {
  return bots.filter((bot) => bot.waiting).sort(byNameThenId);
}
