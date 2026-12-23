import { describe, expect, it } from "vitest";
import type { StatusSnapshot } from "../status/types.js";
import { bot } from "./fakes.js";
import { buildPage } from "./pager.js";
import { actionableBots } from "./sort.js";
import { IDLE_TALK, endTalk, startTalk } from "./talk.js";
import { activeCount, botIcon, buildIcons } from "./view.js";

function snapshot(overrides: Partial<StatusSnapshot> = {}): StatusSnapshot {
  return {
    version: 1,
    generatedAt: "2030-01-01T00:00:00Z",
    bots: [],
    loops: [],
    alerts: [],
    ...overrides,
  };
}

function icons(snap: StatusSnapshot, talk = IDLE_TALK, page = 0) {
  return buildIcons({ snapshot: snap, page: buildPage(actionableBots(snap.bots), page), talk });
}

describe("botIcon", () => {
  it("gives the waiting bot tile with the human name, not the ID", () => {
    expect(botIcon(bot("0f3a9c1d", "waiting", true, "Filtr Połączeń"))).toEqual({
      kind: "waiting-bot",
      label: "Filtr Połączeń",
    });
  });

  it("gives the ID when the font cannot show any character of the name", () => {
    expect(botIcon(bot("0f3a9c1d", "waiting", true, "日本語"))).toEqual({
      kind: "waiting-bot",
      label: "0f3a9c1d",
    });
  });
});

describe("fixed keys", () => {
  it("shows a calm all-clear state when nothing needs a response", () => {
    const result = icons(snapshot());
    expect(result.slice(0, 5)).toEqual([
      { kind: "done" },
      undefined,
      { kind: "alert-clear" },
      { kind: "talk-idle" },
      { kind: "send-idle" },
    ]);
    expect(result.slice(5).every((icon) => icon === undefined)).toBe(true);
  });

  it("counts waiting bots on Key 0 and active bots and loops on Key 1", () => {
    const loop = { id: "l", state: "running", pid: 1, updatedAt: null, stale: false };
    const result = icons(
      snapshot({
        bots: [bot("a", "waiting", true), bot("b", "waiting-x", true), bot("c", "active")],
        loops: [
          { ...loop, alive: true },
          { ...loop, alive: false },
        ],
      }),
    );
    expect(result[0]).toEqual({ kind: "waiting", label: "2" });
    expect(result[1]).toEqual({ kind: "active", label: "2" });
  });

  it("shows an alert on Key 2", () => {
    const alert = { kind: "loop-crashed" as const, source: "l", message: "m" };
    expect(icons(snapshot({ alerts: [alert] }))[2]).toEqual({ kind: "alert" });
  });

  it("follows the talk state on Key 3 and Key 4", () => {
    const talking = icons(snapshot(), startTalk(IDLE_TALK));
    expect([talking[3]?.kind, talking[4]?.kind]).toEqual(["recording", "send-idle"]);
    const ready = icons(snapshot(), endTalk(startTalk(IDLE_TALK)));
    expect([ready[3]?.kind, ready[4]?.kind]).toEqual(["talk-idle", "send-ready"]);
  });
});

describe("bot keys", () => {
  it("puts only waiting bots on Keys 5 and up, sorted by name", () => {
    const result = icons(
      snapshot({
        bots: [
          bot("d", "done"),
          bot("w2", "waiting", true, "Zeta"),
          bot("a", "active"),
          bot("p", "paused"),
          bot("w1", "waiting-input", true, "Alpha"),
        ],
      }),
    );
    expect(result[5]).toEqual({ kind: "waiting-bot", label: "Alpha" });
    expect(result[6]).toEqual({ kind: "waiting-bot", label: "Zeta" });
    expect(result.slice(7).every((icon) => icon === undefined)).toBe(true);
  });

  it("keeps Keys 5 to 14 blank and shows only the active count when no bot waits", () => {
    const result = icons(snapshot({ bots: [bot("a", "active"), bot("p", "paused")] }));
    expect(result[0]).toEqual({ kind: "done" });
    expect(result[1]).toEqual({ kind: "active", label: "1" });
    expect(result.slice(5).every((icon) => icon === undefined)).toBe(true);
  });

  it("never shows the paused icon", () => {
    const states = ["paused", "done", "idle", "unknown", "strange", "active"];
    const result = icons(snapshot({ bots: states.map((state) => bot(state, state)) }));
    expect(result.some((icon) => (icon?.kind as string) === "paused")).toBe(false);
  });

  it("shows Next Page 1/2 on Key 14 for 11 waiting bots", () => {
    const bots = Array.from({ length: 11 }, (_, i) => bot(`b${i}`, "waiting", true));
    expect(icons(snapshot({ bots }))[14]).toEqual({ kind: "next-page", label: "1/2" });
  });
});

describe("activeCount", () => {
  it("adds active bots and live loops", () => {
    expect(activeCount(snapshot({ bots: [bot("a", "active"), bot("b", "done")] }))).toBe(1);
  });
});
