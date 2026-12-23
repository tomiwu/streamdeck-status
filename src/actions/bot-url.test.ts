import { describe, expect, it } from "vitest";
import { botUrl, isSafeBotId } from "./bot-url.js";

describe("botUrl", () => {
  it("makes the Grok Bot URL", () => {
    expect(botUrl("example-bot_1.v2")).toBe("grokbot://app/v1/agent?id=example-bot_1.v2");
  });

  it.each([
    "",
    " ",
    "a b",
    "a&b=c",
    "a/b",
    "a?b",
    "a#b",
    "a%20b",
    "-lead",
    ".lead",
    "a;b",
    "a$(x)",
    "a`x`",
    'a"b',
    "a\nb",
    "boté",
    "a".repeat(65),
  ])("rejects %j", (botId) => {
    expect(isSafeBotId(botId)).toBe(false);
    expect(() => botUrl(botId)).toThrow("The bot ID is not allowed.");
  });

  it("accepts the longest bot ID", () => {
    expect(isSafeBotId("a".repeat(64))).toBe(true);
  });
});
