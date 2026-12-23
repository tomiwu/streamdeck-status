import { describe, expect, it } from "vitest";
import { WAKE_GAP_MS, sleptBetween } from "./wake.js";

describe("sleptBetween", () => {
  it("is false for a normal gap between two ticks", () => {
    expect(sleptBetween(1000, 1067)).toBe(false);
    expect(sleptBetween(1000, 1000 + WAKE_GAP_MS)).toBe(false);
  });

  it("is true when the gap is longer than 15 s", () => {
    expect(WAKE_GAP_MS).toBe(15_000);
    expect(sleptBetween(1000, 1001 + WAKE_GAP_MS)).toBe(true);
  });

  it("accepts another limit", () => {
    expect(sleptBetween(0, 101, 100)).toBe(true);
    expect(sleptBetween(0, 100, 100)).toBe(false);
  });
});
