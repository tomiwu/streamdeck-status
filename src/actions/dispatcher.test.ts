import { describe, expect, it } from "vitest";
import { ActionDispatcher } from "./dispatcher.js";
import { FakeActionRunner } from "./fakes.js";

function setup() {
  const runner = new FakeActionRunner();
  const log: string[] = [];
  const dispatcher = new ActionDispatcher(runner, {
    shortcut: "ctrl_left+space",
    log: (message) => log.push(message),
  });
  return { runner, log, dispatcher };
}

describe("ActionDispatcher", () => {
  it("maps each deck action to one runner call, in order", async () => {
    const { runner, dispatcher } = setup();
    dispatcher.handle({ type: "open", botId: "example-bot" });
    dispatcher.handle({ type: "talkStart" });
    dispatcher.handle({ type: "talkEnd" });
    dispatcher.handle({ type: "send" });
    await dispatcher.idle();
    expect(runner.calls).toEqual([
      "openBot:example-bot",
      "startDictation:ctrl_left+space",
      "stopDictation:ctrl_left+space",
      "sendEnter",
    ]);
  });

  it("logs a failure and goes on with the next action", async () => {
    const { runner, log, dispatcher } = setup();
    runner.failing.add("openBot:a");
    dispatcher.handle({ type: "open", botId: "a" });
    dispatcher.handle({ type: "send" });
    await dispatcher.idle();
    expect(runner.calls).toEqual(["openBot:a", "sendEnter"]);
    expect(log).toEqual(["Action open failed: openBot:a failed"]);
  });

  it("removes secrets from a failure text", async () => {
    const { runner, log, dispatcher } = setup();
    const secret = `ghp${"_"}${"a".repeat(36)}`;
    runner.failing.add(`openBot:${secret}`);
    dispatcher.handle({ type: "open", botId: secret });
    await dispatcher.idle();
    expect(log.join()).not.toContain(secret);
    expect(log.join()).toContain("[REDACTED]");
  });

  it("logs a value that is not an Error", async () => {
    const log: string[] = [];
    const dispatcher = new ActionDispatcher(
      { ...new FakeActionRunner(), sendEnter: () => Promise.reject("plain text") } as never,
      { shortcut: "space", log: (m) => log.push(m) },
    );
    dispatcher.handle({ type: "send" });
    await dispatcher.idle();
    expect(log).toEqual(["Action send failed: plain text"]);
  });
});
