import { FIRST_BOT_KEY, LAST_BOT_KEY } from "../config/schema.js";
import type { BotStatus } from "../status/types.js";
import { KEY_NEXT_PAGE } from "./types.js";

/** Number of bot keys when all bots fit on one page. */
export const BOT_KEY_COUNT = LAST_BOT_KEY - FIRST_BOT_KEY + 1;

/** What one bot key shows. */
export type BotKey =
  | { key: number; kind: "bot"; bot: BotStatus }
  | { key: number; kind: "next-page"; label: string }
  | { key: number; kind: "empty" };

export interface Page {
  /** Page number from 0. */
  index: number;
  count: number;
  keys: BotKey[];
}

/** Number of bots on one page. With more than one page, Key 14 is Next Page. */
export function botsPerPage(botCount: number): number {
  return botCount > BOT_KEY_COUNT ? BOT_KEY_COUNT - 1 : BOT_KEY_COUNT;
}

/** Number of pages. There is always at least one page. */
export function pageCount(botCount: number): number {
  return Math.max(1, Math.ceil(botCount / botsPerPage(botCount)));
}

function keyFor(offset: number, bot: BotStatus | undefined): BotKey {
  const key = FIRST_BOT_KEY + offset;
  return bot ? { key, kind: "bot", bot } : { key, kind: "empty" };
}

/** Make the bot keys of one page from bots that are already sorted. A page number out of range is made to fit. */
export function buildPage(sorted: readonly BotStatus[], requested: number): Page {
  const count = pageCount(sorted.length);
  const index = Math.min(Math.max(0, requested), count - 1);
  const size = botsPerPage(sorted.length);
  const pageBots = sorted.slice(index * size, (index + 1) * size);
  const keys = Array.from({ length: size }, (_, offset) => keyFor(offset, pageBots[offset]));
  if (count > 1) {
    keys.push({ key: KEY_NEXT_PAGE, kind: "next-page", label: `${index + 1}/${count}` });
  }
  return { index, count, keys };
}

/** The number of the page after this one. The last page goes back to the first. */
export function nextPageIndex(page: Page): number {
  return (page.index + 1) % page.count;
}
