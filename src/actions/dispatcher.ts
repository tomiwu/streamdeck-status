import type { DeckAction } from "../deck/controller.js";
import { redact } from "../redaction.js";
import type { ActionRunner } from "./types.js";

export interface DispatcherOptions {
  /** The Handy shortcut. */
  shortcut: string;
  log(message: string): void;
}

type Handlers = {
  [K in DeckAction["type"]]: (action: Extract<DeckAction, { type: K }>) => Promise<void>;
};

/**
 * Runs the deck actions one after the other, in the order that the deck gave them.
 * An action that fails is logged and does not stop the next actions.
 */
export class ActionDispatcher {
  private tail: Promise<void> = Promise.resolve();
  private readonly handlers: Handlers;

  constructor(
    runner: ActionRunner,
    private readonly options: DispatcherOptions,
  ) {
    this.handlers = {
      open: (action) => runner.openBot(action.botId),
      talkStart: () => runner.startDictation(options.shortcut),
      talkEnd: () => runner.stopDictation(options.shortcut),
      send: () => runner.sendEnter(),
    };
  }

  /** Queue an action. */
  handle(action: DeckAction): void {
    this.tail = this.tail.then(() => this.run(action));
  }

  /** Wait until all queued actions are done. */
  idle(): Promise<void> {
    return this.tail;
  }

  private async run(action: DeckAction): Promise<void> {
    try {
      await (this.handlers[action.type] as (a: DeckAction) => Promise<void>)(action);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.options.log(redact(`Action ${action.type} failed: ${reason}`));
    }
  }
}
