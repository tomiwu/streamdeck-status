import { describe, expect, it } from "vitest";
import type { StatusSnapshot } from "../status/types.js";
import { bot } from "./fakes.js";
import { buildPage } from "./pager.js";
import { sortByUrgency } from "./sort.js";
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
  return buildIcons({ snapshot: snap, page: buildPage(sortByUrgency(snap.bots), page), talk });
}

describe("botIcon", () => {
  it.each([
    ["waiting", true, "waiting"],
    ["active", false, "active"],
    ["running", false, "active"],
    ["paused", false, "paused"],
    ["done", false, "paused"],
    ["strange", false, "paused"],
  ])("state %s gives the %s icon", (state, waiting, kind) => {
    expect(botIcon(bot("alpha", state, waiting)).kind).toBe(kind);
  });

  it("uses a short upper-case label", () => {
    expect(botIcon(bot("alphabet", "active")).label).toBe("ALPH");
  });
});

describe("fixed keys", () => {
  it("shows idle icons when nothing happens", () => {
    const result = icons(snapshot());
    expect(result.slice(0, 5)).toEqual([
      { kind: "done" },
      { kind: "paused" },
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
  it("puts sorted bots on Keys 5 and up", () => {
    const result = icons(snapshot({ bots: [bot("d", "done"), bot("w", "waiting", true)] }));
    expect(result[5]).toMatchObject({ kind: "waiting", label: "W" });
    expect(result[6]).toMatchObject({ kind: "paused", label: "D" });
    expect(result[7]).toBeUndefined();
  });

  it("shows Next Page 1/2 on Key 14 for 11 bots", () => {
    const bots = Array.from({ length: 11 }, (_, i) => bot(`b${i}`, "active"));
    expect(icons(snapshot({ bots }))[14]).toEqual({ kind: "next-page", label: "1/2" });
  });
});

describe("activeCount", () => {
  it("adds active bots and live loops", () => {
    expect(activeCount(snapshot({ bots: [bot("a", "active"), bot("b", "done")] }))).toBe(1);
  });
});
