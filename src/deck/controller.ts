import { FRAME_INTERVAL_MS } from "../render/icons.js";
import type { StatusSnapshot } from "../status/types.js";
import {
  DEFAULT_HOLD_THRESHOLD_MS,
  HoldDetector,
  type KeyEvent,
  type KeyEventType,
} from "./hold.js";
import { type Page, buildPage, nextPageIndex } from "./pager.js";
import { KeyPainter } from "./painter.js";
import { Reconnector, type Sleep } from "./reconnect.js";
import { sortByUrgency } from "./sort.js";
import { IDLE_TALK, type TalkState, endTalk, sendDone, startTalk } from "./talk.js";
import { type DeckDevice, KEY_NEXT_WAITING, KEY_SEND, KEY_TALK, type Timers } from "./types.js";
import { buildIcons } from "./view.js";

/** What the deck asks the host to do. The host runs these with macOS tools. */
export type DeckAction =
  | { type: "open"; botId: string }
  | { type: "talkStart" }
  | { type: "talkEnd" }
  | { type: "send" };

export interface DeckSettings {
  /** Brightness from 0 to 100. */
  brightness: number;
  holdThresholdMs: number;
  /** When true, a dictation that ends sends Enter at once. */
  autoSendAfterDictate: boolean;
  /** Time between animation frames. At least 67 ms (15 FPS). */
  frameIntervalMs: number;
}

export const DEFAULT_SETTINGS: DeckSettings = {
  brightness: 80,
  holdThresholdMs: DEFAULT_HOLD_THRESHOLD_MS,
  autoSendAfterDictate: false,
  frameIntervalMs: FRAME_INTERVAL_MS,
};

const EMPTY_SNAPSHOT: StatusSnapshot = {
  version: 1,
  generatedAt: "",
  bots: [],
  loops: [],
  alerts: [],
};

/** Runs the deck: it connects, draws the keys, reads the keys and gives actions. */
export class DeckController {
  private snapshot = EMPTY_SNAPSHOT;
  private pageIndex = 0;
  private talk: TalkState = IDLE_TALK;
  /** The key that holds the dictation now, or undefined. */
  private talkKey: number | undefined;
  private tick = 0;
  private online = false;
  private frameTimer: unknown;
  private drawing: Promise<void> = Promise.resolve();
  private readonly detector: HoldDetector;
  private readonly painter: KeyPainter;
  private readonly reconnector: Reconnector;

  constructor(
    device: DeckDevice,
    private readonly timers: Timers,
    sleep: Sleep,
    private readonly settings: DeckSettings,
    private readonly act: (action: DeckAction) => void,
  ) {
    this.detector = new HoldDetector(
      timers,
      (event) => this.handleEvent(event),
      settings.holdThresholdMs,
    );
    this.painter = new KeyPainter(device);
    this.reconnector = new Reconnector(device, sleep, {
      onConnected: () => this.connected(device),
      onLost: () => this.disconnected(),
    });
    device.onKey((key, down) => this.handleKey(key, down));
  }

  async start(): Promise<void> {
    await this.reconnector.start();
  }

  /** Release a held dictation, make the keys dark and close the deck. It sends no Enter. */
  async stop(): Promise<void> {
    this.reconnector.halt();
    this.disconnected();
    await this.drawing;
    await this.painter.clear().catch(() => {});
    await this.reconnector.stop();
  }

  /** Show new status data. */
  setSnapshot(snapshot: StatusSnapshot): void {
    this.snapshot = snapshot;
    this.refresh();
  }

  /** Wait until the drawing that is queued now is done. */
  settled(): Promise<void> {
    return this.drawing;
  }

  private async connected(device: DeckDevice): Promise<void> {
    if (this.reconnector.isStopped) return;
    await device.setBrightness(this.settings.brightness);
    this.painter.forget();
    this.online = true;
    this.refresh();
    this.scheduleFrame();
  }

  private disconnected(): void {
    this.online = false;
    this.timers.clearTimeout(this.frameTimer);
    this.detector.reset();
    if (this.talkKey !== undefined) this.finishTalk(this.talkKey);
  }

  private scheduleFrame(): void {
    this.frameTimer = this.timers.setTimeout(() => this.frame(), this.settings.frameIntervalMs);
  }

  private frame(): void {
    this.tick += 1;
    this.refresh();
    this.scheduleFrame();
  }

  /** Queue a drawing. A write error means that the deck is gone. */
  private refresh(): void {
    this.drawing = this.drawing.then(() => this.render()).catch(() => this.reconnector.lost());
  }

  private async render(): Promise<void> {
    if (!this.online) return;
    const icons = buildIcons({ snapshot: this.snapshot, page: this.page(), talk: this.talk });
    await this.painter.paint(icons, this.tick);
  }

  private page(): Page {
    const page = buildPage(sortByUrgency(this.snapshot.bots), this.pageIndex);
    this.pageIndex = page.index;
    return page;
  }

  private handleKey(key: number, down: boolean): void {
    if (key === KEY_TALK) this.talkKeyChanged(key, down);
    else this.detectKey(key, down);
  }

  private talkKeyChanged(key: number, down: boolean): void {
    if (down) this.beginTalk(key);
    else this.finishTalk(key);
  }

  private detectKey(key: number, down: boolean): void {
    if (down) this.detector.down(key);
    else this.detector.up(key);
  }

  private handleEvent(event: KeyEvent): void {
    const handlers: Record<KeyEventType, (key: number) => void> = {
      tap: (key) => this.onTap(key),
      holdStart: (key) => this.onHoldStart(key),
      holdEnd: (key) => this.finishTalk(key),
    };
    handlers[event.type](event.key);
  }

  private onTap(key: number): void {
    if (key === KEY_SEND) this.send();
    else if (this.isNextPage(key)) this.nextPage();
    else this.open(this.targetBot(key));
  }

  private onHoldStart(key: number): void {
    const botId = this.targetBot(key);
    if (botId === undefined) return;
    this.open(botId);
    this.beginTalk(key);
  }

  private open(botId: string | undefined): void {
    if (botId !== undefined) this.act({ type: "open", botId });
  }

  /** The bot that a key opens. Key 0 opens the most urgent waiting bot. */
  private targetBot(key: number): string | undefined {
    if (key === KEY_NEXT_WAITING)
      return sortByUrgency(this.snapshot.bots).find((b) => b.waiting)?.id;
    const entry = this.page().keys.find((item) => item.key === key);
    return entry?.kind === "bot" ? entry.bot.id : undefined;
  }

  private isNextPage(key: number): boolean {
    return this.page().keys.some((item) => item.key === key && item.kind === "next-page");
  }

  private nextPage(): void {
    this.pageIndex = nextPageIndex(this.page());
    this.refresh();
  }

  /** A key starts a dictation. Only one key can hold a dictation at a time. */
  private beginTalk(key: number): void {
    if (this.talk.talking) return;
    this.talk = startTalk(this.talk);
    this.talkKey = key;
    this.act({ type: "talkStart" });
    this.refresh();
  }

  /** The key that holds the dictation ends it. Other keys do nothing. */
  private finishTalk(key: number): void {
    if (this.talkKey !== key) return;
    this.talk = endTalk(this.talk);
    this.talkKey = undefined;
    this.act({ type: "talkEnd" });
    if (this.settings.autoSendAfterDictate && !this.reconnector.isStopped) this.send();
    this.refresh();
  }

  private send(): void {
    if (!this.talk.sendReady) return;
    this.talk = sendDone(this.talk);
    this.act({ type: "send" });
    this.refresh();
  }
}
