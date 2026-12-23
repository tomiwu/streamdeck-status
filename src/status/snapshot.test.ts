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

  it("keeps the bot name", () => {
    const bot = { id: "b1", name: "Deck Bot", state: "waiting", waiting: true, summary: "" };
    expect(parseSnapshot(serializeSnapshot({ ...SNAPSHOT, bots: [bot] })).bots).toEqual([bot]);
  });

  it("uses the ID as the name when an old snapshot has no name", () => {
    const old = { id: "b1", state: "waiting", waiting: true, summary: "" };
    for (const name of [undefined, "", 7]) {
      const text = JSON.stringify({ ...SNAPSHOT, bots: [{ ...old, name }] });
      expect(parseSnapshot(text).bots[0]?.name).toBe("b1");
    }
  });

  it("drops a bot entry that is not an object", () => {
    const bot = { id: "b1", name: "b1", state: "done", waiting: false, summary: "" };
    const text = JSON.stringify({ ...SNAPSHOT, bots: [null, "x", bot] });
    expect(parseSnapshot(text).bots).toEqual([bot]);
  });

  it("rejects text that is not JSON", () => {
    expect(() => parseSnapshot("{oops")).toThrow();
  });
});
