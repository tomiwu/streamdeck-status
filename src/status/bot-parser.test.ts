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
      name: "Fix the invented bug",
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
    expect(bot).toEqual({
      id: "b",
      name: "b",
      state: "unknown",
      waiting: false,
      summary: "Only a body line",
    });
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

describe("bot name", () => {
  it("reads the bot field of the frontmatter", () => {
    const text = "---\nbot:  Filtr Połączeń \nstate: waiting\n---\n# Other heading\n";
    expect(parseBotStatus("0f3a9c", text).name).toBe("Filtr Połączeń");
  });

  it.each([
    ["# Kolędy Pianino — Status 2030-01-01", "Kolędy Pianino"],
    ["## Code Factory Dashboard - status: ok", "Code Factory Dashboard"],
    ["#   Plain Name  ", "Plain Name"],
    ["text first\n# Later Name", "Later Name"],
  ])("uses the first heading %j when the bot field is missing", (body, name) => {
    expect(parseBotStatus("0f3a9c", body).name).toBe(name);
  });

  it("uses the heading when the bot field is empty", () => {
    expect(parseBotStatus("0f3a9c", "---\nbot: \n---\n# Deck Bot\n").name).toBe("Deck Bot");
  });

  it("uses the ID when no name is found", () => {
    expect(parseBotStatus("0f3a9c", "---\nstate: done\n---\nno heading\n").name).toBe("0f3a9c");
    expect(parseBotStatus("0f3a9c", "# — Status\n").name).toBe("0f3a9c");
  });

  it("removes secrets from the name and cuts a long name", () => {
    const token = fakeGithubToken();
    expect(parseBotStatus("b", `---\nbot: Bot ${token}\n---\n`).name).toBe("Bot [REDACTED]");
    expect(parseBotStatus("b", `# ${"n".repeat(300)}`).name).toHaveLength(80);
  });
});
