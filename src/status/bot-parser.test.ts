import { describe, expect, it } from "vitest";
import { fakeGithubToken } from "./fakes.js";
import { isWaitingState, parseBotStatus } from "./bot-parser.js";

describe("isWaitingState", () => {
  it("matches the prefix and prefix-dash states only", () => {
    expect(isWaitingState("waiting", ["waiting"])).toBe(true);
    expect(isWaitingState("waiting-input", ["waiting"])).toBe(true);
    expect(isWaitingState("waitingroom", ["waiting"])).toBe(false);
    expect(isWaitingState("working", ["waiting"])).toBe(false);
  });

  it("ignores case and spaces in prefixes and skips empty prefixes", () => {
    expect(isWaitingState("blocked-x", [" Blocked "])).toBe(true);
    expect(isWaitingState("-x", [""])).toBe(false);
    expect(isWaitingState("", [""])).toBe(false);
  });

  it("uses a configured prefix list", () => {
    expect(isWaitingState("blocked-on-human", ["waiting", "blocked"])).toBe(true);
  });
});

describe("parseBotStatus", () => {
  it("parses a normal file", () => {
    const bot = parseBotStatus("alpha", "---\nstate: Working\n---\n# Fix the invented bug\nmore");
    expect(bot).toEqual({
      id: "alpha",
      state: "working",
      waiting: false,
      summary: "Fix the invented bug",
    });
  });

  it("flags a waiting-* state", () => {
    expect(parseBotStatus("b", "---\nstate: waiting-review\n---\n").waiting).toBe(true);
  });

  it("keeps an unknown state name", () => {
    expect(parseBotStatus("b", "---\nstate: dancing\n---\n").state).toBe("dancing");
  });

  it("uses unknown when the frontmatter is missing", () => {
    const bot = parseBotStatus("b", "Only a body line\n");
    expect(bot).toEqual({ id: "b", state: "unknown", waiting: false, summary: "Only a body line" });
  });

  it("uses unknown when the state field is missing or empty", () => {
    expect(parseBotStatus("b", "---\nname: x\n---\n").state).toBe("unknown");
    expect(parseBotStatus("b", "---\nstate:\n---\n").state).toBe("unknown");
  });

  it("tolerates an empty file and binary-like junk", () => {
    expect(parseBotStatus("b", "").state).toBe("unknown");
    expect(parseBotStatus("b", "\u0000\u0001---\n:::\n").state).toBe("unknown");
  });

  it("cuts a long summary", () => {
    expect(parseBotStatus("b", "x".repeat(500)).summary).toHaveLength(200);
  });

  it("does not keep the start of a secret that the length limit cuts", () => {
    const line = `${"x".repeat(180)} ${fakeGithubToken()}`;
    const { summary } = parseBotStatus("b", line);
    expect(summary).not.toContain("ghp_");
    expect(summary.endsWith("[REDACTED]")).toBe(true);
  });

  it("uses custom waiting prefixes", () => {
    expect(parseBotStatus("b", "---\nstate: paused\n---\n", ["paused"]).waiting).toBe(true);
  });
});
