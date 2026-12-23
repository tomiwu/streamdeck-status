import { describe, expect, it } from "vitest";
import { bot } from "./fakes.js";
import { sortByUrgency, urgencyRank } from "./sort.js";

describe("urgencyRank", () => {
  it.each([
    ["waiting", true, 0],
    ["waiting-input", true, 0],
    ["active", false, 1],
    ["running", false, 1],
    ["paused", false, 2],
    ["done", false, 2],
    ["unknown", false, 2],
  ])("%s gives %i", (state, waiting, rank) => {
    expect(urgencyRank(bot("x", state, waiting))).toBe(rank);
  });
});

describe("sortByUrgency", () => {
  it("puts waiting first, then active, then paused and done", () => {
    const sorted = sortByUrgency([
      bot("d", "done"),
      bot("a", "active"),
      bot("w", "waiting", true),
      bot("p", "paused"),
      bot("r", "running"),
      bot("x", "waiting-review", true),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(["w", "x", "a", "r", "d", "p"]);
  });

  it("does not change the input", () => {
    const input = [bot("b", "done"), bot("a", "active")];
    sortByUrgency(input);
    expect(input.map((item) => item.id)).toEqual(["b", "a"]);
  });
});
