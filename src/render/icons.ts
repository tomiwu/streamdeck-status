import { drawCenteredText, drawTextLines, shortLabel, tileLines } from "./font.js";
import { type Rgb, createFrame, fillRect, scaleColor } from "./frame.js";
import { CENTER, drawBorder, drawRing, fillDisc } from "./shapes.js";

/** Frame rate cap for animated keys. */
export const MAX_FPS = 15;

/** Time between two frames at the frame rate cap, in milliseconds. */
export const FRAME_INTERVAL_MS = Math.ceil(1000 / MAX_FPS);

/** Ticks in one pulse. The number is even, so two consecutive ticks never give the same level. */
const PULSE_TICKS = 12;

const CYAN: Rgb = [0, 200, 255];
const AMBER: Rgb = [255, 176, 0];
const RED: Rgb = [255, 32, 32];
const GREEN: Rgb = [32, 220, 64];
const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

/** The built-in icon kinds. */
export type IconKind =
  | "active"
  | "waiting"
  | "waiting-bot"
  | "alert"
  | "alert-clear"
  | "recording"
  | "talk-idle"
  | "send-ready"
  | "send-idle"
  | "done"
  | "next-page";

/**
 * What to draw. `tick` counts frames from 0. `label` is a short text, for example a count.
 * For `waiting-bot`, `label` is the bot name. The tile shows it on up to 2 lines.
 */
export interface IconRequest {
  kind: IconKind;
  label?: string;
  tick?: number;
}

interface DrawContext {
  frame: Uint8Array;
  label: string;
  tick: number;
}

/** Level from 0 to 1. The level is 1 at tick 0 and falls and rises once per pulse. */
function pulse(tick: number): number {
  return 0.5 + 0.5 * Math.cos((2 * Math.PI * tick) / PULSE_TICKS);
}

function labelScale(label: string): number {
  return label.length <= 2 ? 5 : 3;
}

function drawLabel(context: DrawContext, color: Rgb): void {
  const label = shortLabel(context.label);
  drawCenteredText(context.frame, label, labelScale(label), color);
}

function drawActive(context: DrawContext): void {
  const start = context.tick / MAX_FPS;
  drawRing(context.frame, 33, 7, CYAN, { start, span: 0.75 });
  drawLabel(context, CYAN);
}

function drawWaiting(context: DrawContext): void {
  fillDisc(context.frame, CENTER, CENTER, 29, scaleColor(AMBER, 0.4 + 0.6 * pulse(context.tick)));
  drawLabel(context, BLACK);
}

/** A bot that needs a response: a pulsing amber frame and the name in white on black. */
function drawWaitingBot(context: DrawContext): void {
  drawBorder(context.frame, 5, scaleColor(AMBER, 0.35 + 0.65 * pulse(context.tick)));
  drawTextLines(context.frame, tileLines(context.label), 2, WHITE);
}

function drawAlert(context: DrawContext): void {
  drawBorder(context.frame, 9, scaleColor(RED, 0.15 + 0.85 * pulse(context.tick)));
}

function drawAlertClear(context: DrawContext): void {
  drawCenteredText(context.frame, "OK", 6, GREEN);
}

/** Draw a microphone: a body, a stand shaped like a U, a stem and a base. */
function drawMic(frame: Uint8Array, color: Rgb): void {
  fillRect(frame, 30, 12, 12, 24, color);
  fillDisc(frame, CENTER, 14, 6, color);
  fillRect(frame, 22, 28, 3, 14, color);
  fillRect(frame, 47, 28, 3, 14, color);
  fillRect(frame, 22, 42, 28, 3, color);
  fillRect(frame, 34, 45, 4, 12, color);
  fillRect(frame, 26, 57, 20, 4, color);
}

function drawRecording(context: DrawContext): void {
  const level = pulse(context.tick);
  drawRing(context.frame, 35, 3, scaleColor(RED, 0.2 + 0.5 * level));
  drawMic(context.frame, scaleColor(RED, 0.55 + 0.45 * level));
}

function drawTalkIdle(context: DrawContext): void {
  drawMic(context.frame, scaleColor(RED, 0.25));
}

function drawSend(context: DrawContext, level: number): void {
  drawBorder(context.frame, 3, scaleColor(GREEN, level));
  drawCenteredText(context.frame, "SEND", 3, scaleColor(GREEN, level));
}

function drawSendReady(context: DrawContext): void {
  drawSend(context, 1);
}

function drawSendIdle(context: DrawContext): void {
  drawSend(context, 0.2);
}

function drawDone(context: DrawContext): void {
  drawRing(context.frame, 30, 5, scaleColor(GREEN, 0.3));
}

function drawNextPage(context: DrawContext): void {
  drawBorder(context.frame, 3, scaleColor(CYAN, 0.5));
  drawLabel(context, CYAN);
}

const DRAWERS: Record<IconKind, (context: DrawContext) => void> = {
  active: drawActive,
  waiting: drawWaiting,
  "waiting-bot": drawWaitingBot,
  alert: drawAlert,
  "alert-clear": drawAlertClear,
  recording: drawRecording,
  "talk-idle": drawTalkIdle,
  "send-ready": drawSendReady,
  "send-idle": drawSendIdle,
  done: drawDone,
  "next-page": drawNextPage,
};

const ANIMATED: ReadonlySet<IconKind> = new Set([
  "active",
  "waiting",
  "waiting-bot",
  "alert",
  "recording",
]);

/** True when the icon changes from tick to tick. Only these keys need a frame rate. */
export function isAnimated(kind: IconKind): boolean {
  return ANIMATED.has(kind);
}

/** Draw one 72x72 RGB24 frame. The result has 15,552 bytes. */
export function renderIcon(request: IconRequest): Uint8Array {
  const frame = createFrame();
  DRAWERS[request.kind]({ frame, label: request.label ?? "", tick: request.tick ?? 0 });
  return frame;
}
