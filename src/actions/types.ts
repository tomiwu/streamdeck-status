/** What the deck can ask the host to do. */
export interface ActionRunner {
  /** Open one bot in Grok Bot. It rejects a bot ID that is not safe. */
  openBot(botId: string): Promise<void>;
  /** Press the keys of the dictation shortcut and hold them. */
  startDictation(shortcut: string): Promise<void>;
  /** Release the keys of the dictation shortcut. */
  stopDictation(shortcut: string): Promise<void>;
  /** Press and release the Enter key. */
  sendEnter(): Promise<void>;
}

/** Runs a program with arguments. There is no shell. Tests give a fake. */
export interface CommandRunner {
  run(file: string, args: readonly string[]): Promise<void>;
}

/** One key event for the operating system. */
export interface KeyStroke {
  /** macOS virtual key code. */
  code: number;
  /** True for key down, false for key up. */
  down: boolean;
  /** Modifier flags that are set for this event. */
  flags: number;
}

/** Sends key events to the operating system in the given order. Tests give a fake. */
export interface KeyPoster {
  post(strokes: readonly KeyStroke[]): Promise<void>;
}
