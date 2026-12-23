import { parseSnapshot, serializeSnapshot } from "./snapshot.js";
import type { StatusPublisher, StatusSnapshot, StatusSource } from "./types.js";

export type FetchLike = typeof fetch;

export interface GistOptions {
  /** Gist ID or Gist URL. */
  gist: string;
  /** Token. A private Gist needs it. */
  token?: string;
  fetch: FetchLike;
  /** Name of the file in the Gist. */
  fileName?: string;
}

const API_ROOT = "https://api.github.com/gists";
export const DEFAULT_FILE_NAME = "status.json";

/** Get the Gist ID from an ID or from a Gist URL. */
export function parseGistId(gist: string): string {
  const id =
    gist
      .trim()
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "")
      .split("/")
      .pop() ?? "";
  if (!/^[A-Za-z0-9]+$/.test(id)) throw new Error("The Gist ID is not valid.");
  return id;
}

function buildHeaders(options: GistOptions): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  return headers;
}

async function request(options: GistOptions, init: RequestInit): Promise<unknown> {
  const url = `${API_ROOT}/${parseGistId(options.gist)}`;
  const response = await options.fetch(url, { ...init, headers: buildHeaders(options) });
  if (!response.ok) throw new Error(`The Gist request failed with status ${response.status}.`);
  return response.json();
}

interface GistFile {
  content?: string;
  truncated?: boolean;
}

function extractContent(body: unknown, fileName: string): string {
  const files = (body as { files?: Record<string, GistFile | undefined> }).files;
  const file = files?.[fileName];
  if (file?.content === undefined || file.truncated) {
    throw new Error(`The Gist has no complete file named ${fileName}.`);
  }
  return file.content;
}

/** Reads the snapshot from a Gist with an HTTPS GET. */
export class GistStatusSource implements StatusSource {
  constructor(private readonly options: GistOptions) {}

  async read(): Promise<StatusSnapshot> {
    const body = await request(this.options, { method: "GET" });
    return parseSnapshot(extractContent(body, this.options.fileName ?? DEFAULT_FILE_NAME));
  }
}

/** Writes the snapshot to a Gist with an HTTPS PATCH. */
export class GistPublisher implements StatusPublisher {
  constructor(private readonly options: GistOptions) {}

  async publish(snapshot: StatusSnapshot): Promise<void> {
    const name = this.options.fileName ?? DEFAULT_FILE_NAME;
    const content = serializeSnapshot(snapshot);
    const body = JSON.stringify({ files: { [name]: { content } } });
    await request(this.options, { method: "PATCH", body });
  }
}
