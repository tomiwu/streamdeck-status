import { botUrl } from "./bot-url.js";
import { ENTER_KEY, parseShortcut, pressStrokes, releaseStrokes, tapStrokes } from "./shortcut.js";
import type { ActionRunner, CommandRunner, KeyPoster } from "./types.js";

/** Runs the deck actions on macOS. It never uses a shell. */
export class MacOsActionRunner implements ActionRunner {
  constructor(
    private readonly commands: CommandRunner,
    private readonly keys: KeyPoster,
  ) {}

  async openBot(botId: string): Promise<void> {
    await this.commands.run("open", [botUrl(botId)]);
  }

  async startDictation(shortcut: string): Promise<void> {
    await this.keys.post(pressStrokes(parseShortcut(shortcut)));
  }

  async stopDictation(shortcut: string): Promise<void> {
    await this.keys.post(releaseStrokes(parseShortcut(shortcut)));
  }

  async sendEnter(): Promise<void> {
    await this.keys.post(tapStrokes([ENTER_KEY]));
  }
}
