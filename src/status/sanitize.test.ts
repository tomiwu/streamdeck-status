import { describe, expect, it } from "vitest";
import { fakeGithubToken } from "./fakes.js";
import { redactDeep } from "./sanitize.js";

describe("redactDeep", () => {
  it("redacts strings in nested objects, arrays and keys", () => {
    const token = fakeGithubToken();
    const input = { a: [`x ${token}`, 3, null, true], [`k ${token}`]: { b: "password=hunter2" } };
    const output = JSON.stringify(redactDeep(input));
    expect(output).not.toContain(token);
    expect(output).not.toContain("hunter2");
    expect(output).toContain("[REDACTED]");
  });

  it("keeps values without secrets", () => {
    const input = { n: 1, s: "plain", list: ["a"], none: null };
    expect(redactDeep(input)).toEqual(input);
  });

  it("does not change its input", () => {
    const input = { s: "token=abc123" };
    redactDeep(input);
    expect(input.s).toBe("token=abc123");
  });
});
