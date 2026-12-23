import { describe, expect, it } from "vitest";
import { FakeCommandRunner } from "./fakes.js";
import { OsascriptKeyPoster, buildKeyScript } from "./osascript.js";

describe("buildKeyScript", () => {
  it("holds the key events as numbers and booleans", () => {
    const script = buildKeyScript([{ code: 59, down: true, flags: 262144 }]);
    expect(script).toContain("[[59,true,262144]]");
    expect(script).toContain("CGEventPost");
  });
});

describe("OsascriptKeyPoster", () => {
  it("runs osascript with the script as one argument", async () => {
    const commands = new FakeCommandRunner();
    const strokes = [{ code: 36, down: true, flags: 0 }];
    await new OsascriptKeyPoster(commands).post(strokes);
    expect(commands.calls).toEqual([
      { file: "osascript", args: ["-l", "JavaScript", "-e", buildKeyScript(strokes)] },
    ]);
  });

  it("runs nothing for an empty list", async () => {
    const commands = new FakeCommandRunner();
    await new OsascriptKeyPoster(commands).post([]);
    expect(commands.calls).toEqual([]);
  });
});
