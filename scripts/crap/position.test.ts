import { describe, expect, it } from "vitest";
import { type Range, spansLine, startsAfter } from "./position.js";

function range(sl: number, sc: number, el: number, ec: number): Range {
  return { start: { line: sl, column: sc }, end: { line: el, column: ec } };
}

describe("spansLine", () => {
  it("accepts the first, a middle and the last line", () => {
    const r = range(2, 4, 6, 1);
    expect([2, 4, 6].map((line) => spansLine(r, line))).toEqual([true, true, true]);
  });

  it("rejects lines outside the range", () => {
    const r = range(2, 4, 6, 1);
    expect([1, 7].map((line) => spansLine(r, line))).toEqual([false, false]);
  });
});

describe("startsAfter", () => {
  it("compares the line first", () => {
    expect(startsAfter(range(2, 0, 3, 0), range(1, 9, 9, 0))).toBe(true);
    expect(startsAfter(range(1, 9, 3, 0), range(2, 0, 9, 0))).toBe(false);
  });

  it("compares the column on the same line", () => {
    expect(startsAfter(range(1, 5, 1, 9), range(1, 2, 1, 20))).toBe(true);
    expect(startsAfter(range(1, 2, 1, 9), range(1, 5, 1, 20))).toBe(false);
  });

  it("is false for equal starts", () => {
    expect(startsAfter(range(1, 2, 1, 9), range(1, 2, 3, 0))).toBe(false);
  });
});
