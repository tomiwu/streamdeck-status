import { describe, expect, it } from "vitest";
import type { FunctionUnit } from "./complexity.js";
import { type FileCoverage, unitCoverage } from "./coverage.js";

function unit(name: string, sl: number, el: number): FunctionUnit {
  return {
    name,
    complexity: 1,
    start: { line: sl, column: 0 },
    end: { line: el, column: 1 },
  };
}

function stmt(line: number) {
  return { start: { line, column: 2 }, end: { line, column: 10 } };
}

function at(line: number) {
  return { start: { line, column: 0 }, end: { line, column: 1 } };
}

const EMPTY: FileCoverage = { statementMap: {}, s: {}, fnMap: {}, f: {} };

describe("unitCoverage", () => {
  it("returns the covered fraction of statements", () => {
    const fn = unit("a", 1, 10);
    const file: FileCoverage = {
      ...EMPTY,
      statementMap: { "0": stmt(2), "1": stmt(3), "2": stmt(4), "3": stmt(5) },
      s: { "0": 1, "1": 5, "2": 0, "3": 0 },
    };
    expect(unitCoverage([fn], file).get(fn)).toBe(0.5);
  });

  it("gives a statement to the innermost unit only", () => {
    const outer = unit("outer", 1, 10);
    const inner = unit("inner", 3, 5);
    const file: FileCoverage = {
      ...EMPTY,
      statementMap: { "0": stmt(2), "1": stmt(4) },
      s: { "0": 1, "1": 0 },
    };
    const result = unitCoverage([outer, inner], file);
    expect(result.get(outer)).toBe(1);
    expect(result.get(inner)).toBe(0);
  });

  it("gives a shared line to the unit that starts last", () => {
    const outer = unit("outer", 1, 4);
    const arrow: FunctionUnit = { ...unit("arrow", 2, 2), start: { line: 2, column: 8 } };
    const file: FileCoverage = {
      ...EMPTY,
      statementMap: { "0": at(2), "1": at(3) },
      s: { "0": 0, "1": 1 },
    };
    const result = unitCoverage([outer, arrow], file);
    expect(result.get(arrow)).toBe(0);
    expect(result.get(outer)).toBe(1);
  });

  it("ignores statements outside every unit", () => {
    const fn = unit("a", 5, 8);
    const file: FileCoverage = {
      ...EMPTY,
      statementMap: { "0": stmt(1), "1": stmt(6) },
      s: { "0": 0, "1": 1 },
    };
    expect(unitCoverage([fn], file).get(fn)).toBe(1);
  });

  it("uses function hit counts when a unit has no statement", () => {
    const ran = unit("ran", 1, 1);
    const idle = unit("idle", 3, 3);
    const file: FileCoverage = {
      ...EMPTY,
      fnMap: { "0": { loc: at(1) }, "1": { loc: at(3) } },
      f: { "0": 2, "1": 0 },
    };
    const result = unitCoverage([ran, idle], file);
    expect(result.get(ran)).toBe(1);
    expect(result.get(idle)).toBe(0);
  });
});
