import { describe, expect, it } from "vitest";
import { bot } from "./fakes.js";
import { actionableBots, isActiveBot } from "./sort.js";

describe("isActiveBot", () => {
  it.each([
    ["waiting", true, false],
    ["waiting-input", true, false],
    ["active", true, false],
    ["active", false, true],
    ["running", false, true],
    ["paused", false, false],
    ["done", false, false],
    ["unknown", false, false],
  ])("%s (waiting %s) gives %s", (state, waiting, active) => {
    expect(isActiveBot(bot("x", state, waiting))).toBe(active);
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
