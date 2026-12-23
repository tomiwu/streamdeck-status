import { tileLines } from "../render/font.js";
import type { IconRequest } from "../render/icons.js";
import type { BotStatus, StatusSnapshot } from "../status/types.js";
import type { BotKey, Page } from "./pager.js";
import type { KeyIcons } from "./painter.js";
import { isActiveBot } from "./sort.js";
import type { TalkState } from "./talk.js";
import { KEY_COUNT } from "./types.js";

export interface ViewInput {
  snapshot: StatusSnapshot;
  page: Page;
  talk: TalkState;
}

/**
 * The icon of one bot tile. Only bots that wait get a tile. The tile shows the human name.
 * When the font cannot show any character of the name, the tile shows the ID.
 */
export function botIcon(bot: BotStatus): IconRequest {
  const readable = tileLines(bot.name).length > 0;
  return { kind: "waiting-bot", label: readable ? bot.name : bot.id };
}

/** Count of bots and of live loops that run now. */
export function activeCount(snapshot: StatusSnapshot): number {
  const bots = snapshot.bots.filter(isActiveBot).length;
  return bots + snapshot.loops.filter((loop) => loop.alive).length;
}

function nextWaitingIcon(snapshot: StatusSnapshot): IconRequest {
  const waiting = snapshot.bots.filter((bot) => bot.waiting).length;
  return waiting > 0 ? { kind: "waiting", label: String(waiting) } : { kind: "done" };
}

/** The active count, or a dark key when nothing runs. */
function activeIcon(snapshot: StatusSnapshot): IconRequest | undefined {
  const count = activeCount(snapshot);
  return count > 0 ? { kind: "active", label: String(count) } : undefined;
}

function botKeyIcon(key: BotKey): IconRequest | undefined {
  if (key.kind === "bot") return botIcon(key.bot);
  return key.kind === "next-page" ? { kind: "next-page", label: key.label } : undefined;
}

/** Make the icon of each of the 15 keys. The page must hold only actionable bots. */
export function buildIcons(input: ViewInput): KeyIcons {
  const icons: (IconRequest | undefined)[] = new Array(KEY_COUNT).fill(undefined);
  const { snapshot, talk } = input;
  icons[0] = nextWaitingIcon(snapshot);
  icons[1] = activeIcon(snapshot);
  icons[2] = { kind: snapshot.alerts.length > 0 ? "alert" : "alert-clear" };
  icons[3] = { kind: talk.talking ? "recording" : "talk-idle" };
  icons[4] = { kind: talk.sendReady ? "send-ready" : "send-idle" };
  for (const key of input.page.keys) icons[key.key] = botKeyIcon(key);
  return icons;
}
