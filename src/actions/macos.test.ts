import { describe, expect, it } from "vitest";
import { FakeCommandRunner, FakeKeyPoster } from "./fakes.js";
import { MacOsActionRunner } from "./macos.js";

function setup() {
  const commands = new FakeCommandRunner();
  const keys = new FakeKeyPoster();
  return { commands, keys, runner: new MacOsActionRunner(commands, keys) };
}

describe("openBot", () => {
  it("runs open with one URL argument", async () => {
    const { commands, runner } = setup();
    await runner.openBot("example-bot");
    expect(commands.calls).toEqual([
      { file: "open", args: ["grokbot://app/v1/agent?id=example-bot"] },
    ]);
  });

  it("does not run anything for a bot ID that is not safe", async () => {
    const { commands, runner } = setup();
    await expect(runner.openBot("x&y=1; rm -rf /")).rejects.toThrow("not allowed");
    expect(commands.calls).toEqual([]);
  });
});

describe("dictation", () => {
  it("holds the shortcut keys down and then releases them", async () => {
    const { keys, runner } = setup();
    await runner.startDictation("ctrl_left+space");
    await runner.stopDictation("ctrl_left+space");
    expect(keys.batches).toEqual([
      [
        { code: 59, down: true, flags: 0x40000 },
        { code: 49, down: true, flags: 0x40000 },
      ],
      [
        { code: 49, down: false, flags: 0x40000 },
        { code: 59, down: false, flags: 0 },
      ],
    ]);
  });

  it("uses the shortcut that the caller gives", async () => {
    const { keys, runner } = setup();
    await runner.startDictation("option+shift+space");
    expect(keys.batches[0]?.map((stroke) => stroke.code)).toEqual([58, 56, 49]);
  });

  it("rejects a shortcut with an unknown key and posts nothing", async () => {
    const { keys, runner } = setup();
    await expect(runner.startDictation("hyper+space")).rejects.toThrow("unknown key");
    expect(keys.batches).toEqual([]);
  });
});

describe("sendEnter", () => {
  it("presses and releases Enter", async () => {
    const { keys, runner } = setup();
    await runner.sendEnter();
    expect(keys.batches).toEqual([
      [
        { code: 36, down: true, flags: 0 },
        { code: 36, down: false, flags: 0 },
      ],
    ]);
  });
});
