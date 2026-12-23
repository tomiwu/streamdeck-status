import { describe, expect, it } from "vitest";
import { fakeFetch, fakeGithubToken } from "./fakes.js";
import { GistPublisher, GistStatusSource, parseGistId } from "./gist.js";
import { serializeSnapshot } from "./snapshot.js";
import type { StatusSnapshot } from "./types.js";

const SNAPSHOT: StatusSnapshot = {
  version: 1,
  generatedAt: "2026-12-23T12:00:00.000Z",
  bots: [],
  loops: [],
  alerts: [],
};

describe("parseGistId", () => {
  it("accepts an ID and URLs", () => {
    expect(parseGistId("abc123")).toBe("abc123");
    expect(parseGistId(" https://gist.github.com/someone/abc123/ ")).toBe("abc123");
    expect(parseGistId("https://gist.github.com/abc123?file=status.json#x")).toBe("abc123");
  });

  it("rejects a bad ID", () => {
    expect(() => parseGistId("")).toThrow("not valid");
    expect(() => parseGistId("abc 123!")).toThrow("not valid");
  });
});

describe("GistStatusSource", () => {
  it("reads the snapshot with a GET and a bearer token", async () => {
    const token = fakeGithubToken();
    const content = serializeSnapshot(SNAPSHOT);
    const { fetch, requests } = fakeFetch(200, { files: { "status.json": { content } } });
    const snapshot = await new GistStatusSource({ gist: "abc123", token, fetch }).read();
    expect(snapshot).toEqual(SNAPSHOT);
    expect(requests[0]?.url).toBe("https://api.github.com/gists/abc123");
    expect(requests[0]?.init.method).toBe("GET");
    expect((requests[0]?.init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${token}`,
    );
  });

  it("sends no Authorization header without a token", async () => {
    const { fetch, requests } = fakeFetch(200, {
      files: { "s.json": { content: serializeSnapshot(SNAPSHOT) } },
    });
    await new GistStatusSource({ gist: "abc123", fetch, fileName: "s.json" }).read();
    expect(requests[0]?.init.headers).not.toHaveProperty("Authorization");
  });

  it("fails on an HTTP error without the token in the message", async () => {
    const token = fakeGithubToken();
    const { fetch } = fakeFetch(404, { message: "Not Found" });
    const read = new GistStatusSource({ gist: "abc123", token, fetch }).read();
    await expect(read).rejects.toThrow("status 404");
    await expect(read).rejects.not.toThrow(token);
  });

  it("fails when the file is missing, empty of content or truncated", async () => {
    for (const body of [
      {},
      { files: {} },
      { files: { "status.json": {} } },
      { files: { "status.json": { content: "x", truncated: true } } },
    ]) {
      const { fetch } = fakeFetch(200, body);
      await expect(new GistStatusSource({ gist: "abc123", fetch }).read()).rejects.toThrow(
        "no complete file",
      );
    }
  });
});

describe("GistPublisher", () => {
  it("updates the Gist with a PATCH", async () => {
    const { fetch, requests } = fakeFetch(200, {});
    await new GistPublisher({
      gist: "https://gist.github.com/u/abc123",
      token: "t",
      fetch,
    }).publish(SNAPSHOT);
    const request = requests[0];
    expect(request?.url).toBe("https://api.github.com/gists/abc123");
    expect(request?.init.method).toBe("PATCH");
    const body = JSON.parse(String(request?.init.body));
    expect(body.files["status.json"].content).toBe(serializeSnapshot(SNAPSHOT));
  });

  it("fails on an HTTP error", async () => {
    const { fetch } = fakeFetch(403, {});
    await expect(new GistPublisher({ gist: "abc123", fetch }).publish(SNAPSHOT)).rejects.toThrow(
      "status 403",
    );
  });
});
