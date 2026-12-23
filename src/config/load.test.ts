import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { memoryFs } from "../status/fakes.js";
import { ConfigError } from "./errors.js";
import { loadConfig, parseConfig } from "./load.js";

const MINIMAL = "source:\n  type: gist\n  gistId: abc123\n";

function issuesOf(text: string) {
  try {
    parseConfig(text);
  } catch (error) {
    if (error instanceof ConfigError) return error.issues;
    throw error;
  }
  throw new Error("The config was valid.");
}

describe("defaults", () => {
  it("fills every default for a minimal gist config", () => {
    expect(parseConfig(MINIMAL)).toEqual({
      source: {
        type: "gist",
        gistId: "abc123",
        tokenEnvVar: "STREAMDECK_GIST_TOKEN",
        pollIntervalMs: 30000,
      },
      deck: { brightness: 80, fps: 15 },
      handy: { shortcut: "ctrl_left+space", holdThresholdMs: 350, autoSendAfterDictate: false },
      waitingStatePrefixes: ["waiting"],
    });
  });

  it("keeps defaults for fields that a partial section omits", () => {
    const config = parseConfig(`${MINIMAL}deck:\n  brightness: 40\n`);
    expect(config.deck).toEqual({ brightness: 40, fps: 15 });
  });
});

describe("valid custom config", () => {
  const CUSTOM = `
source:
  type: gist
  gistUrl: https://gist.github.com/example-user/abc123
  tokenEnvVar: MY_TOKEN
  pollIntervalMs: 60000
deck: { brightness: 0, fps: 1 }
handy: { shortcut: option+shift+space, holdThresholdMs: 500, autoSendAfterDictate: true }
waitingStatePrefixes: [waiting, blocked]
icons:
  active: ./active.gif
  bot-one: ./one.GIF
keyOverrides:
  "5": bot-one
  "14": bot-two
`;

  it("keeps every custom value", () => {
    const config = parseConfig(CUSTOM);
    expect(config.source).toMatchObject({ tokenEnvVar: "MY_TOKEN", pollIntervalMs: 60000 });
    expect(config.deck).toEqual({ brightness: 0, fps: 1 });
    expect(config.handy).toEqual({
      shortcut: "option+shift+space",
      holdThresholdMs: 500,
      autoSendAfterDictate: true,
    });
    expect(config.waitingStatePrefixes).toEqual(["waiting", "blocked"]);
    expect(config.icons).toEqual({ active: "./active.gif", "bot-one": "./one.GIF" });
    expect(config.keyOverrides).toEqual({ "5": "bot-one", "14": "bot-two" });
  });

  it("accepts a file source", () => {
    const config = parseConfig("source:\n  type: file\n  path: ./status.json\n");
    expect(config.source).toEqual({ type: "file", path: "./status.json" });
  });

  it("accepts the example file", () => {
    const url = new URL("../../config.example.yaml", import.meta.url);
    expect(parseConfig(readFileSync(url, "utf8")).source.type).toBe("gist");
  });
});

describe("missing required fields", () => {
  it("names the source field when it is missing", () => {
    expect(issuesOf("deck: {}\n")).toEqual([
      expect.objectContaining({ field: "source", expected: "a value of type object" }),
    ]);
  });

  it("names the type field when it is missing", () => {
    const [issue] = issuesOf("source:\n  gistId: abc\n");
    expect(issue?.field).toBe("source.type");
  });

  it("asks for a gistId or a gistUrl", () => {
    const [issue] = issuesOf("source:\n  type: gist\n");
    expect(issue).toMatchObject({ field: "source.gistId", expected: "a gistId or a gistUrl" });
  });

  it("asks for a path in a file source", () => {
    const [issue] = issuesOf("source:\n  type: file\n");
    expect(issue).toMatchObject({ field: "source.path", expected: "a value of type string" });
    expect(issue?.message).toContain("The field is missing.");
  });

  it("rejects an empty file", () => {
    const [issue] = issuesOf("");
    expect(issue).toMatchObject({ field: "(root)", expected: "a value of type object" });
  });
});

describe("invalid values", () => {
  it.each([
    ["deck.brightness", "deck:\n  brightness: 101\n", "a whole number from 0 to 100"],
    ["deck.brightness", "deck:\n  brightness: -1\n", "a whole number from 0 to 100"],
    ["deck.fps", "deck:\n  fps: 16\n", "a whole number from 1 to 15"],
    ["deck.fps", "deck:\n  fps: 0\n", "a whole number from 1 to 15"],
    ["deck.fps", "deck:\n  fps: 7.5\n", "a whole number from 1 to 15"],
    ["deck.fps", "deck:\n  fps: fast\n", "a whole number from 1 to 15"],
    ["handy.holdThresholdMs", "handy:\n  holdThresholdMs: 0\n", "a whole number from 1 to 10000"],
    ["handy.autoSendAfterDictate", "handy:\n  autoSendAfterDictate: maybe\n", "true or false"],
    ["handy.shortcut", "handy:\n  shortcut: ''\n", "a non-empty shortcut"],
    ["waitingStatePrefixes", "waitingStatePrefixes: []\n", "at least one prefix"],
    ["waitingStatePrefixes", "waitingStatePrefixes: waiting\n", "a value of type array"],
    ["icons.active", "icons:\n  active: ./a.png\n", "a path to a .gif file"],
    ["keyOverrides.4", "keyOverrides:\n  '4': bot\n", "a key number from 5 to 14"],
    ["keyOverrides.15", "keyOverrides:\n  '15': bot\n", "a key number from 5 to 14"],
    ["keyOverrides.05", "keyOverrides:\n  '05': bot\n", "a key number from 5 to 14"],
    ["keyOverrides.top", "keyOverrides:\n  top: bot\n", "a key number from 5 to 14"],
    ["keyOverrides.5", "keyOverrides:\n  '5': ''\n", "a non-empty bot ID"],
  ])("names %s", (field, extra, expected) => {
    const issues = issuesOf(MINIMAL + extra);
    expect(issues).toContainEqual(expect.objectContaining({ field, expected }));
  });

  it("names a poll interval out of range", () => {
    const text = "source:\n  type: gist\n  gistId: a\n  pollIntervalMs: 10\n";
    expect(issuesOf(text)[0]).toMatchObject({ field: "source.pollIntervalMs" });
  });

  it("rejects a bad gistUrl", () => {
    const text = "source:\n  type: gist\n  gistUrl: not-a-url\n";
    expect(issuesOf(text)[0]?.field).toBe("source.gistUrl");
  });

  it("rejects an unknown source type", () => {
    const [issue] = issuesOf("source:\n  type: ftp\n");
    expect(issue).toMatchObject({ field: "source.type", expected: 'one of "gist", "file"' });
  });

  it("names unknown keys", () => {
    const [issue] = issuesOf(`${MINIMAL}colour: red\n`);
    expect(issue).toMatchObject({ field: "(root)", expected: "only the documented keys" });
    expect(issue?.message).toContain("Remove: colour.");
  });

  it("reports every invalid field", () => {
    const issues = issuesOf(`${MINIMAL}deck:\n  brightness: 200\n  fps: 99\n`);
    expect(issues.map((issue) => issue.field)).toEqual(["deck.brightness", "deck.fps"]);
  });

  it("puts the field and the expected value in the error message", () => {
    expect(() => parseConfig(`${MINIMAL}deck:\n  fps: 99\n`)).toThrow(
      'Invalid config field "deck.fps": expected a whole number from 1 to 15.',
    );
  });

  it("states the received type", () => {
    const [issue] = issuesOf(`${MINIMAL}deck: 5\n`);
    expect(issue?.message).toContain("The value has the type number.");
  });
});

describe("invalid YAML syntax", () => {
  it("throws a ConfigError with the line number", () => {
    const [issue] = issuesOf("source: [unclosed\n");
    expect(issue).toMatchObject({ field: "(file)", expected: "valid YAML" });
    expect(issue?.message).toMatch(/at line \d+/);
  });

  it("rejects duplicate keys", () => {
    expect(issuesOf("source: {}\nsource: {}\n")[0]?.field).toBe("(file)");
  });
});

describe("loadConfig", () => {
  it("reads and validates a file", async () => {
    const fs = memoryFs({ "/etc/deck/config.yaml": MINIMAL });
    expect((await loadConfig(fs, "/etc/deck/config.yaml")).source.type).toBe("gist");
  });

  it("throws a ConfigError when the file is missing", async () => {
    const result = loadConfig(memoryFs({}), "/none/config.yaml");
    await expect(result).rejects.toBeInstanceOf(ConfigError);
    await expect(result).rejects.toThrow("Cannot find /none/config.yaml.");
  });
});
