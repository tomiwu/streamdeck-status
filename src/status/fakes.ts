import type { FetchLike } from "./gist.js";
import type { BoxFs } from "./types.js";

/** Make an in-memory file system from a map of full path to text. */
export function memoryFs(files: Record<string, string>): BoxFs {
  const paths = Object.keys(files);
  return {
    async listDir(dir) {
      const prefix = `${dir}/`;
      const children = paths
        .filter((path) => path.startsWith(prefix))
        .map((path) => path.slice(prefix.length).split("/")[0] ?? "");
      return [...new Set(children)];
    },
    async readText(path) {
      return files[path];
    },
  };
}

export interface RecordedRequest {
  url: string;
  init: RequestInit;
}

/** Make a fake `fetch` that records each request and gives one fixed JSON answer. */
export function fakeFetch(
  status: number,
  body: unknown,
): { fetch: FetchLike; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetch: FetchLike = async (input, init) => {
    requests.push({ url: String(input), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  };
  return { fetch, requests };
}

/** Make a fake token. The text is built at run time so that secret scanners do not flag it. */
export function fakeGithubToken(): string {
  return `${"ghp"}_${"Q7w8E9r0T1".repeat(4)}`;
}
