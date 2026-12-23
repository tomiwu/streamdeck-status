import { describe, expect, it } from "vitest";
import { type CliDeps, runCli } from "./cli.js";
import { fakeFetch, fakeGithubToken, memoryFs } from "./fakes.js";

const NOW = Date.parse("2026-12-23T12:00:00.000Z");
const FILES = { "/workspace/bot-status/a.md": "---\nstate: working\n---\nBusy" };

function makeDeps(status = 200, stops = 1) {
  const { fetch, requests } = fakeFetch(status, {});
  const logs: string[] = [];
  const sleeps: number[] = [];
  let checks = 0;
  const deps: CliDeps = {
    fs: memoryFs(FILES),
    isAlive: () => true,
    now: () => NOW,
    fetch,
    log: (message) => logs.push(message),
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    shouldStop: () => ++checks > stops,
  };
  return { deps, requests, logs, sleeps };
}

describe("runCli", () => {
  it("publishes once and uses the token from the named variable", async () => {
    const { deps, requests, logs } = makeDeps();
    const token = fakeGithubToken();
    const code = await runCli(
      ["--gist", "abc123", "--token-env", "MY_TOKEN"],
      { MY_TOKEN: token },
      deps,
    );
    expect(code).toBe(0);
    expect(requests).toHaveLength(1);
    expect((requests[0]?.init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${token}`,
    );
    expect(logs[0]).toContain("Published 1 bots, 0 loops, 0 alerts");
  });

  it("takes the Gist from the environment", async () => {
    const { deps, requests } = makeDeps();
    expect(await runCli([], { STREAMDECK_GIST: "abc123" }, deps)).toBe(0);
    expect(requests[0]?.url).toBe("https://api.github.com/gists/abc123");
  });

  it("returns 1 and logs a redacted reason when publish fails", async () => {
    const { deps, logs } = makeDeps(500);
    expect(await runCli(["--gist", "abc123"], {}, deps)).toBe(1);
    expect(logs[0]).toContain("Publish failed");
  });

  it("logs a non-Error failure", async () => {
    const { deps, logs } = makeDeps();
    deps.fetch = () => Promise.reject(`token=${fakeGithubToken()}`);
    expect(await runCli(["--gist", "abc123"], {}, deps)).toBe(1);
    expect(logs[0]).toBe("Publish failed: [REDACTED]");
  });

  it("repeats until the stop signal and keeps going after an error", async () => {
    const { deps, requests, sleeps } = makeDeps(500, 3);
    const code = await runCli(["--gist", "abc123", "--interval-ms", "30000"], {}, deps);
    expect(code).toBe(0);
    expect(requests).toHaveLength(3);
    expect(sleeps).toEqual([30000, 30000, 30000]);
  });

  it("returns 2 and prints usage for bad arguments", async () => {
    for (const argv of [
      [],
      ["--gist", "a", "--interval-ms", "0"],
      ["--gist", "a", "--stale-after-ms", "x"],
      ["--nope"],
    ]) {
      const { deps, logs, requests } = makeDeps();
      expect(await runCli(argv, {}, deps)).toBe(2);
      expect(logs[0]).toContain("Usage:");
      expect(requests).toHaveLength(0);
    }
  });

  it("passes root, stale time and waiting prefixes to the collector", async () => {
    const { deps, requests } = makeDeps();
    deps.fs = memoryFs({ "/data/bot-status/a.md": "---\nstate: paused\n---\n" });
    const argv = [
      "--gist",
      "abc123",
      "--root",
      "/data",
      "--stale-after-ms",
      "5",
      "--waiting-prefix",
      "paused",
    ];
    expect(await runCli(argv, {}, deps)).toBe(0);
    const content = JSON.parse(String(requests[0]?.init.body)).files["status.json"].content;
    expect(JSON.parse(content).bots[0].waiting).toBe(true);
  });
});
