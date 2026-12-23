import { describe, expect, it } from "vitest";
import { parseSnapshot, serializeSnapshot } from "./snapshot.js";
import type { StatusSnapshot } from "./types.js";

const SNAPSHOT: StatusSnapshot = {
  version: 1,
  generatedAt: "2026-12-23T12:00:00.000Z",
  bots: [],
  loops: [],
  alerts: [],
};

describe("snapshot text", () => {
  it("round-trips a snapshot", () => {
    expect(parseSnapshot(serializeSnapshot(SNAPSHOT))).toEqual(SNAPSHOT);
  });

  it("rejects text that is not a snapshot", () => {
    for (const text of [
      "null",
      "[]",
      '{"version":2}',
      '{"version":1,"generatedAt":"x","bots":[],"loops":[]}',
    ]) {
      expect(() => parseSnapshot(text)).toThrow("not a version 1 status snapshot");
    }
  });

  it("rejects text that is not JSON", () => {
    expect(() => parseSnapshot("{oops")).toThrow();
  });
});
