import { UNKNOWN_STATE } from "./bot-parser.js";
import type { Alert, LoopStatus } from "./types.js";

/** Default age after which a loop without updates is stalled: 10 minutes. */
export const DEFAULT_STALE_AFTER_MS = 10 * 60 * 1000;

/** Default age after which a loop that does not run is old and gives no alert: 24 hours. */
export const DEFAULT_RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** States that show a loop has ended on purpose or does no work. A dead process is then normal. */
const FINISHED_STATES: ReadonlySet<string> = new Set([
  "done",
  "complete",
  "completed",
  "stopped",
  "idle",
]);

/** JSON keys of the last update time, in the order of preference. */
const TIME_KEYS: readonly string[] = ["updatedAt", "updated_at", "last_progress_at"];

export interface LoopDeps {
  /** Tell if a process with this PID runs. */
  isAlive(pid: number): boolean;
  /** Current time in milliseconds since the epoch. */
  now(): number;
  staleAfterMs: number;
  /**
   * A loop that does not run gives alerts only when its last update is not older than this.
   * Old loop state directories then give no alerts.
   */
  recentWindowMs: number;
}

export interface LoopFiles {
  id: string;
  /** Text of `*-loop.status.json`. */
  statusText: string | undefined;
  /** Text of `*-loop.pid`. */
  pidText: string | undefined;
}

export interface LoopResult {
  loop: LoopStatus;
  alerts: Alert[];
}

function parseJsonObject(text: string | undefined): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text ?? "");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function toPid(value: unknown): number | null {
  const pid = typeof value === "string" ? Number(value.trim()) : value;
  return typeof pid === "number" && Number.isInteger(pid) && pid > 0 ? pid : null;
}

/** Read a time as an ISO string or as epoch milliseconds. Return null when it is invalid. */
function toTimeMs(value: unknown): number | null {
  const time = typeof value === "string" ? Date.parse(value) : value;
  if (typeof time !== "number" || Number.isNaN(new Date(time).getTime())) return null;
  return time;
}

/** The first time in the JSON that is valid, or null. */
function findTimeMs(json: Record<string, unknown>): number | null {
  const times = TIME_KEYS.map((key) => toTimeMs(json[key]));
  return times.find((time) => time !== null) ?? null;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** A state that is not empty, then a phase that is not empty, then `unknown`. */
function toState(json: Record<string, unknown>): string {
  return toText(json.state) || toText(json.phase) || UNKNOWN_STATE;
}

function isStale(updatedMs: number | null, deps: LoopDeps): boolean {
  return updatedMs === null || deps.now() - updatedMs > deps.staleAfterMs;
}

function isRecent(updatedMs: number | null, deps: LoopDeps): boolean {
  return updatedMs !== null && deps.now() - updatedMs <= deps.recentWindowMs;
}

function buildLoop(
  files: LoopFiles,
  json: Record<string, unknown>,
  updatedMs: number | null,
  deps: LoopDeps,
): LoopStatus {
  const pid = toPid(files.pidText) ?? toPid(json.pid);
  return {
    id: files.id,
    state: toState(json),
    pid,
    updatedAt: updatedMs === null ? null : new Date(updatedMs).toISOString(),
    alive: pid !== null && deps.isAlive(pid),
    stale: isStale(updatedMs, deps),
  };
}

/** A known state that is not finished. */
function isActiveState(state: string): boolean {
  return state !== UNKNOWN_STATE && !FINISHED_STATES.has(state);
}

/** True when the loop runs now, or when it worked a short time ago and has a PID or an active state. */
function needsAlerts(loop: LoopStatus, recent: boolean): boolean {
  if (FINISHED_STATES.has(loop.state)) return false;
  if (loop.alive) return true;
  return recent && (loop.pid !== null || isActiveState(loop.state));
}

function buildAlerts(loop: LoopStatus): Alert[] {
  const alerts: Alert[] = [];
  if (loop.pid !== null && !loop.alive) {
    alerts.push({
      kind: "loop-crashed",
      source: loop.id,
      message: `Process ${loop.pid} of loop ${loop.id} is not running.`,
    });
  }
  if (loop.stale) {
    alerts.push({
      kind: "loop-stalled",
      source: loop.id,
      message: `Loop ${loop.id} has no recent update.`,
    });
  }
  return alerts;
}

/** Parse the files of one loop. The parser never throws: bad input gives an alert. */
export function parseLoop(files: LoopFiles, deps: LoopDeps): LoopResult {
  const json = parseJsonObject(files.statusText);
  const updatedMs = findTimeMs(json);
  const loop = buildLoop(files, json, updatedMs, deps);
  const alerts = needsAlerts(loop, isRecent(updatedMs, deps)) ? buildAlerts(loop) : [];
  return { loop, alerts };
}
