import { Project } from "ts-morph";
import { describe, expect, it } from "vitest";
import { findFunctionUnits } from "./complexity.js";

function units(code: string) {
  const project = new Project({ useInMemoryFileSystem: true });
  return findFunctionUnits(project.createSourceFile("sample.ts", code));
}

function complexityOf(body: string): number {
  const [unit] = units(`function f(a: number, b: number) {\n${body}\n}`);
  return unit?.complexity ?? -1;
}

describe("findFunctionUnits", () => {
  it("gives CC 1 for straight-line code", () => {
    expect(complexityOf("return a + b;")).toBe(1);
  });

  it("counts if, else-if and loops", () => {
    expect(complexityOf("if (a) { return 1; } else if (b) { return 2; }")).toBe(3);
    expect(complexityOf("for (let i = 0; i < a; i++) {} while (b) {} do {} while (a);")).toBe(4);
    expect(complexityOf("for (const x of [a]) {} for (const k in {}) {}")).toBe(3);
  });

  it("counts case clauses, catch clauses and ternaries", () => {
    expect(complexityOf("switch (a) { case 1: break; case 2: break; default: break; }")).toBe(3);
    expect(complexityOf("try { a; } catch { b; }")).toBe(2);
    expect(complexityOf("return a ? 1 : 2;")).toBe(2);
  });

  it("counts logical operators but not arithmetic ones", () => {
    expect(complexityOf("return (a && b) || (a ?? b);")).toBe(4);
    expect(complexityOf("let c = a; c ||= b; return c + a * b;")).toBe(2);
  });

  it("counts nested functions as separate units", () => {
    const result = units(
      "function outer(a: boolean) { const inner = () => a && a; return inner; }",
    );
    const byName = Object.fromEntries(result.map((u) => [u.name, u.complexity]));
    expect(byName).toEqual({ outer: 1, inner: 2 });
  });

  it("names methods, anonymous functions and records positions", () => {
    const result = units("class A {\n  m() { return 1; }\n}\n[1].map(function () { return 2; });");
    expect(result.map((u) => u.name).sort()).toEqual(["<anonymous>", "m"]);
    const method = result.find((u) => u.name === "m");
    expect(method?.start).toEqual({ line: 2, column: 2 });
    expect(method?.end.line).toBe(2);
  });
});
