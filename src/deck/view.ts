import { shortLabel } from "../render/font.js";
import type { IconKind, IconRequest } from "../render/icons.js";
import type { BotStatus, StatusSnapshot } from "../status/types.js";
import type { BotKey, Page } from "./pager.js";
import type { KeyIcons } from "./painter.js";
import { urgencyRank } from "./sort.js";
import type { TalkState } from "./talk.js";
import { KEY_COUNT } from "./types.js";

export interface ViewInput {
  snapshot: StatusSnapshot;
  page: Page;
  talk: TalkState;
}

const BOT_KINDS: readonly IconKind[] = ["waiting", "active", "paused"];

/** The icon of one bot tile. It follows the urgency rank. A state that is not known gets the paused icon. */
export function botIcon(bot: BotStatus): IconRequest {
  const kind = BOT_KINDS[urgencyRank(bot)] as IconKind;
  return { kind, label: shortLabel(bot.id.toUpperCase()) };
}

/** Count of bots and of live loops that run now. */
export function activeCount(snapshot: StatusSnapshot): number {
  const bots = snapshot.bots.filter((bot) => urgencyRank(bot) === 1).length;
  return bots + snapshot.loops.filter((loop) => loop.alive).length;
}

function nextWaitingIcon(snapshot: StatusSnapshot): IconRequest {
  const waiting = snapshot.bots.filter((bot) => bot.waiting).length;
  return waiting > 0 ? { kind: "waiting", label: String(waiting) } : { kind: "done" };
}

function activeIcon(snapshot: StatusSnapshot): IconRequest {
  const count = activeCount(snapshot);
  return count > 0 ? { kind: "active", label: String(count) } : { kind: "paused" };
}

function botKeyIcon(key: BotKey): IconRequest | undefined {
  if (key.kind === "bot") return botIcon(key.bot);
  return key.kind === "next-page" ? { kind: "next-page", label: key.label } : undefined;
}

/** Make the icon of each of the 15 keys. */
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
