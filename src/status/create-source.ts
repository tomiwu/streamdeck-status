import type { Config } from "../config/schema.js";
import { FileStatusSource } from "./file-source.js";
import { type FetchLike, GistStatusSource } from "./gist.js";
import type { BoxFs, StatusSource } from "./types.js";

export interface SourceDeps {
  fs: BoxFs;
  fetch: FetchLike;
  env: Record<string, string | undefined>;
}

/** Make the `StatusSource` that the `source` part of the configuration describes. */
export function createSource(source: Config["source"], deps: SourceDeps): StatusSource {
  if (source.type === "file") return new FileStatusSource(deps.fs, source.path);
  return new GistStatusSource({
    gist: source.gistId ?? source.gistUrl ?? "",
    token: deps.env[source.tokenEnvVar],
    fetch: deps.fetch,
  });
}
