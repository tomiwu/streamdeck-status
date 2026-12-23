import { describe, expect, it } from "vitest";
import { IDLE_TALK, endTalk, sendDone, startTalk } from "./talk.js";

describe("talk state", () => {
  it("starts idle", () => {
    expect(IDLE_TALK).toEqual({ talking: false, sendReady: false });
  });

  it("goes from idle to talking, to send ready, to idle", () => {
    const talking = startTalk(IDLE_TALK);
    expect(talking).toEqual({ talking: true, sendReady: false });
    const ready = endTalk(talking);
    expect(ready).toEqual({ talking: false, sendReady: true });
    expect(sendDone(ready)).toEqual(IDLE_TALK);
  });

  it("clears the send light when a new dictation starts", () => {
    const ready = endTalk(startTalk(IDLE_TALK));
    expect(startTalk(ready)).toEqual({ talking: true, sendReady: false });
  });
});
