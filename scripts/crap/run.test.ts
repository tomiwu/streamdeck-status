import { Project } from "ts-morph";
import { describe, expect, it } from "vitest";
import type { FileCoverage } from "./coverage.js";
import { type CrapIo, analyzeFile, formatReport, runCrapCheck } from "./run.js";

const CODE = [
  "export function simple() {",
  "  return 1;",
  "}",
  "export function branchy(a: number) {",
  "  if (a > 1) return 1;",
  "  if (a > 2) return 2;",
  "  if (a > 3) return 3;",
  "  if (a > 4) return 4;",
  "  return 5;",
  "}",
].join("\n");

function stmt(line: number) {
  return { start: { line, column: 2 }, end: { line, column: 12 } };
}

function coverage(branchyHits: number): FileCoverage {
  return {
    statementMap: { "0": stmt(2), "1": stmt(5), "2": stmt(9) },
    s: { "0": 1, "1": branchyHits, "2": branchyHits },
    fnMap: {},
    f: {},
  };
}

function fakeIo(cov: FileCoverage): { io: CrapIo; logs: string[] } {
  const project = new Project({ useInMemoryFileSystem: true });
  const logs: string[] = [];
  const io: CrapIo = {
    readCoverage: () => ({ "/fake/sample.ts": cov }),
    loadSource: (path) => project.createSourceFile(path, CODE, { overwrite: true }),
    log: (message) => logs.push(message),
  };
  return { io, logs };
}

describe("analyzeFile", () => {
  it("scores each function", () => {
    const source = new Project({ useInMemoryFileSystem: true }).createSourceFile("a.ts", CODE);
    const [simple, branchy] = analyzeFile("a.ts", source, coverage(0));
    expect(simple).toMatchObject({ name: "simple", complexity: 1, coverage: 1, crap: 1 });
    expect(branchy).toMatchObject({ name: "branchy", complexity: 5, coverage: 0, line: 4 });
    expect(branchy?.crap).toBe(30);
  });
});

describe("formatReport", () => {
  it("writes one readable line", () => {
    const line = formatReport({
      file: "a.ts",
      name: "f",
      line: 3,
      complexity: 2,
      coverage: 0.5,
      crap: 2.5,
    });
    expect(line).toBe("a.ts:3 f CC=2 cov=50% CRAP=2.50");
  });
});

describe("runCrapCheck", () => {
  it("returns 1 and reports a function with a high CRAP score", () => {
    const { io, logs } = fakeIo(coverage(0));
    expect(runCrapCheck(io)).toBe(1);
    expect(logs[0]).toContain("FAIL /fake/sample.ts:4 branchy");
    expect(logs.at(-1)).toBe("crap: 2 functions checked, 1 failed");
  });

  it("returns 0 when every function passes", () => {
    const { io, logs } = fakeIo(coverage(3));
    expect(runCrapCheck(io)).toBe(0);
    expect(logs).toEqual(["crap: 2 functions checked, 0 failed"]);
  });
});
