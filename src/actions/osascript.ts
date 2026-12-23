import type { CommandRunner, KeyPoster, KeyStroke } from "./types.js";

/**
 * Make a JavaScript for Automation script that posts the key events.
 * The script holds numbers and booleans only, so no text from outside can enter it.
 */
export function buildKeyScript(strokes: readonly KeyStroke[]): string {
  const rows = JSON.stringify(strokes.map((s) => [s.code, s.down, s.flags]));
  return [
    'ObjC.import("ApplicationServices");',
    `for (const [code, down, flags] of ${rows}) {`,
    "  const event = $.CGEventCreateKeyboardEvent($(), code, down);",
    "  $.CGEventSetFlags(event, flags);",
    "  $.CGEventPost($.kCGHIDEventTap, event);",
    "}",
  ].join("\n");
}

/** Posts key events with `osascript`. macOS must allow Accessibility for the app that runs the daemon. */
export class OsascriptKeyPoster implements KeyPoster {
  constructor(private readonly commands: CommandRunner) {}

  async post(strokes: readonly KeyStroke[]): Promise<void> {
    if (strokes.length === 0) return;
    await this.commands.run("osascript", ["-l", "JavaScript", "-e", buildKeyScript(strokes)]);
  }
}
