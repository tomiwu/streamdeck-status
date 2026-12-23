import { describe, expect, it } from "vitest";
import { bot } from "./fakes.js";
import { actionableBots, urgencyRank } from "./sort.js";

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

describe("actionableBots", () => {
  it("keeps only waiting bots", () => {
    const bots = actionableBots([
      bot("d", "done"),
      bot("a", "active"),
      bot("w", "waiting", true),
      bot("p", "paused"),
      bot("r", "running"),
      bot("i", "idle"),
      bot("u", "unknown"),
      bot("x", "waiting-review", true),
    ]);
    expect(bots.map((item) => item.id)).toEqual(["w", "x"]);
  });

  it("sorts by name and then by ID", () => {
    const bots = actionableBots([
      bot("3", "waiting", true, "Zeta"),
      bot("2", "waiting", true, "Alpha"),
      bot("1", "waiting", true, "Alpha"),
    ]);
    expect(bots.map((item) => item.id)).toEqual(["1", "2", "3"]);
  });

  it("does not change the input", () => {
    const input = [bot("b", "waiting", true), bot("a", "waiting", true)];
    actionableBots(input);
    expect(input.map((item) => item.id)).toEqual(["b", "a"]);
  });
});
