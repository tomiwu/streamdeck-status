/** State of Key 3 (HOLD TO TALK) and Key 4 (SEND). */
export interface TalkState {
  /** True while a talk key is down. */
  talking: boolean;
  /** True after a dictation ends, until a send. */
  sendReady: boolean;
}

export const IDLE_TALK: TalkState = { talking: false, sendReady: false };

/** A talk key went down. A new dictation clears the send light. */
export function startTalk(state: TalkState): TalkState {
  return { ...state, talking: true, sendReady: false };
}

/** The talk key came up. The send light turns on. */
export function endTalk(state: TalkState): TalkState {
  return { ...state, talking: false, sendReady: true };
}

/** The send key was used. The send light turns off. */
export function sendDone(state: TalkState): TalkState {
  return { ...state, sendReady: false };
}
