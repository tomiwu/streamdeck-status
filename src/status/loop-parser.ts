import { UNKNOWN_STATE } from "./bot-parser.js";
import type { Alert, LoopStatus } from "./types.js";

/** Default age after which a loop without updates is stalled: 10 minutes. */
export const DEFAULT_STALE_AFTER_MS = 10 * 60 * 1000;

/** States that show a loop has ended on purpose. A dead process is then normal. */
const FINISHED_STATES: ReadonlySet<string> = new Set(["done", "complete", "completed", "stopped"]);

export interface LoopDeps {
  /** Tell if a process with this PID runs. */
  isAlive(pid: number): boolean;
  /** Current time in milliseconds since the epoch. */
  now(): number;
  staleAfterMs: number;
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

function toState(value: unknown): string {
  const state = typeof value === "string" ? value.trim().toLowerCase() : "";
  return state === "" ? UNKNOWN_STATE : state;
}

function isStale(updatedMs: number | null, deps: LoopDeps): boolean {
  return updatedMs === null || deps.now() - updatedMs > deps.staleAfterMs;
}

function buildLoop(files: LoopFiles, deps: LoopDeps): LoopStatus {
  const json = parseJsonObject(files.statusText);
  const pid = toPid(files.pidText) ?? toPid(json.pid);
  const updatedMs = toTimeMs(json.updatedAt);
  return {
    id: files.id,
    state: toState(json.state),
    pid,
    updatedAt: updatedMs === null ? null : new Date(updatedMs).toISOString(),
    alive: pid !== null && deps.isAlive(pid),
    stale: isStale(updatedMs, deps),
  };
}

function buildAlerts(loop: LoopStatus): Alert[] {
  if (FINISHED_STATES.has(loop.state)) return [];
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
  const loop = buildLoop(files, deps);
  return { loop, alerts: buildAlerts(loop) };
}
