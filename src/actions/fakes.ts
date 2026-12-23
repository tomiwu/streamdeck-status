import type { ActionRunner, CommandRunner, KeyPoster, KeyStroke } from "./types.js";

/** A command runner that records the calls. It can fail. */
export class FakeCommandRunner implements CommandRunner {
  readonly calls: { file: string; args: readonly string[] }[] = [];
  /** The error that every call throws, or undefined. */
  failWith: Error | undefined;

  async run(file: string, args: readonly string[]): Promise<void> {
    this.calls.push({ file, args });
    if (this.failWith) throw this.failWith;
  }
}

/** A key poster that records the key events. */
export class FakeKeyPoster implements KeyPoster {
  readonly batches: (readonly KeyStroke[])[] = [];

  async post(strokes: readonly KeyStroke[]): Promise<void> {
    this.batches.push(strokes);
  }
}

/** An action runner that records a short text for each call. */
export class FakeActionRunner implements ActionRunner {
  readonly calls: string[] = [];
  /** Calls that fail. Each entry is the text of a call, for example `openBot:x`. */
  readonly failing = new Set<string>();

  openBot(botId: string): Promise<void> {
    return this.record(`openBot:${botId}`);
  }

  startDictation(shortcut: string): Promise<void> {
    return this.record(`startDictation:${shortcut}`);
  }

  stopDictation(shortcut: string): Promise<void> {
    return this.record(`stopDictation:${shortcut}`);
  }

  sendEnter(): Promise<void> {
    return this.record("sendEnter");
  }

  private async record(call: string): Promise<void> {
    this.calls.push(call);
    if (this.failing.has(call)) throw new Error(`${call} failed`);
  }
}
