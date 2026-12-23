/** State of one bot, from one `bot-status/*.md` file. */
export interface BotStatus {
  id: string;
  /** Human name from the `bot:` field or the first heading. It is the ID when no name is found. */
  name: string;
  /** Lower-case state name. Unknown names stay as they are. `unknown` means no state. */
  state: string;
  /** True when the state matches a waiting prefix. */
  waiting: boolean;
  /** First text line of the file body. It can be empty. */
  summary: string;
}

/** State of one Sandcastle loop. */
export interface LoopStatus {
  id: string;
  state: string;
  pid: number | null;
  /** ISO 8601 time of the last update, or null when it is missing or invalid. */
  updatedAt: string | null;
  /** True when the process of the loop is running. */
  alive: boolean;
  /** True when the last update is too old or missing. */
  stale: boolean;
}

export type AlertKind = "loop-crashed" | "loop-stalled";

/** A problem that the deck must show. */
export interface Alert {
  kind: AlertKind;
  source: string;
  message: string;
}

/** The full data that the collector publishes as `status.json`. */
export interface StatusSnapshot {
  version: 1;
  /** ISO 8601 time at which the collector made the snapshot. */
  generatedAt: string;
  bots: BotStatus[];
  loops: LoopStatus[];
  alerts: Alert[];
}

/** A place that supplies status snapshots. */
export interface StatusSource {
  read(): Promise<StatusSnapshot>;
}

/** A place that accepts status snapshots. */
export interface StatusPublisher {
  publish(snapshot: StatusSnapshot): Promise<void>;
}

/** The part of the file system that the collector uses. */
export interface BoxFs {
  /** Names of the entries in a directory. An empty list when the directory is missing. */
  listDir(path: string): Promise<string[]>;
  /** Text of a file, or undefined when the file is missing. */
  readText(path: string): Promise<string | undefined>;
}
