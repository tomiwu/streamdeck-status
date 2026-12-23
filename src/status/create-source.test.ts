import { describe, expect, it } from "vitest";
import { parseConfig } from "../config/load.js";
import { createSource } from "./create-source.js";
import { fakeFetch, memoryFs } from "./fakes.js";

const SNAPSHOT = '{"version":1,"generatedAt":"t","bots":[],"loops":[],"alerts":[]}';
const GIST_BODY = { files: { "status.json": { content: SNAPSHOT } } };

const sourceOf = (yaml: string) => parseConfig(yaml).source;

describe("createSource", () => {
  it("reads a local file for a file source", async () => {
    const config = sourceOf("source:\n  type: file\n  path: /tmp/status.json\n");
    const source = createSource(config, {
      fs: memoryFs({ "/tmp/status.json": SNAPSHOT }),
      fetch: fakeFetch(200, {}).fetch,
      env: {},
    });
    expect((await source.read()).generatedAt).toBe("t");
  });

  it("reads a Gist with the token from the named variable", async () => {
    const { fetch, requests } = fakeFetch(200, GIST_BODY);
    const config = "source:\n  type: gist\n  gistId: abc123\n  tokenEnvVar: MY_TOKEN\n";
    const source = createSource(sourceOf(config), {
      fs: memoryFs({}),
      fetch,
      env: { MY_TOKEN: "fake-token-value" },
    });
    await source.read();
    expect(requests.map((r) => r.url)).toEqual(["https://api.github.com/gists/abc123"]);
    expect((requests[0]?.init.headers as Record<string, string>).Authorization).toBe(
      "Bearer fake-token-value",
    );
  });

  it("takes the Gist ID from a Gist URL and sends no token when the variable is empty", async () => {
    const { fetch, requests } = fakeFetch(200, GIST_BODY);
    const config = "source:\n  type: gist\n  gistUrl: https://gist.github.com/someone/abc123\n";
    await createSource(sourceOf(config), { fs: memoryFs({}), fetch, env: {} }).read();
    expect(requests.map((r) => r.url)).toEqual(["https://api.github.com/gists/abc123"]);
    expect(requests[0]?.init.headers).not.toHaveProperty("Authorization");
  });
});
