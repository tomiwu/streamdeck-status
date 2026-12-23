import { describe, expect, it } from "vitest";
import { CRAP_THRESHOLD, crapScore, isFailing } from "./score.js";

describe("crapScore", () => {
  it("equals CC when coverage is full", () => {
    expect(crapScore(4, 1)).toBe(4);
  });

  it("adds CC squared when coverage is zero", () => {
    expect(crapScore(3, 0)).toBe(12);
  });

  it("uses the cube of the uncovered fraction", () => {
    expect(crapScore(2, 0.5)).toBeCloseTo(2.5);
  });
});

describe("isFailing", () => {
  it("passes below the threshold", () => {
    expect(isFailing(CRAP_THRESHOLD - 0.01)).toBe(false);
  });

  it("fails at the threshold", () => {
    expect(isFailing(CRAP_THRESHOLD)).toBe(true);
  });
});
