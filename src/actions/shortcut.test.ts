import { describe, expect, it } from "vitest";
import { ENTER_KEY, parseShortcut, pressStrokes, releaseStrokes, tapStrokes } from "./shortcut.js";

const CONTROL = 0x40000;

describe("parseShortcut", () => {
  it("reads the default Handy shortcut", () => {
    expect(parseShortcut("ctrl_left+space")).toEqual([
      { code: 59, flag: CONTROL },
      { code: 49, flag: 0 },
    ]);
  });

  it("ignores case and spaces, and puts modifiers first", () => {
    const chord = parseShortcut(" Space + Option_Left + SHIFT ");
    expect(chord.map((key) => key.code)).toEqual([58, 56, 49]);
  });

  it("reads letters, digits and the other named keys", () => {
    const codes = ["a", "z", "0", "9", "return", "enter", "tab", "escape", "command_right"];
    expect(parseShortcut(codes.join("+")).map((key) => key.code)).toEqual([
      54, 0, 6, 29, 25, 36, 36, 48, 53,
    ]);
  });

  it.each(["", "ctrl_left+", "hyper+space", "constructor", "__proto__"])("rejects %j", (text) => {
    expect(() => parseShortcut(text)).toThrow("The shortcut has an unknown key");
  });
});

describe("strokes", () => {
  const chord = parseShortcut("option+shift+space");

  it("presses the keys in order and adds the flags of the keys that are down", () => {
    expect(pressStrokes(chord)).toEqual([
      { code: 58, down: true, flags: 0x80000 },
      { code: 56, down: true, flags: 0x80000 | 0x20000 },
      { code: 49, down: true, flags: 0x80000 | 0x20000 },
    ]);
  });

  it("releases the keys in reverse order and removes the flags", () => {
    expect(releaseStrokes(chord)).toEqual([
      { code: 49, down: false, flags: 0x80000 | 0x20000 },
      { code: 56, down: false, flags: 0x80000 },
      { code: 58, down: false, flags: 0 },
    ]);
  });

  it("taps: presses, then releases", () => {
    const strokes = tapStrokes([ENTER_KEY]);
    expect(strokes).toEqual([
      { code: 36, down: true, flags: 0 },
      { code: 36, down: false, flags: 0 },
    ]);
  });
});
