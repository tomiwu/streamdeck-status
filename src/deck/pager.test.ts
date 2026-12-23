import { describe, expect, it } from "vitest";
import { bot } from "./fakes.js";
import { type BotKey, botsPerPage, buildPage, nextPageIndex, pageCount } from "./pager.js";

const bots = (count: number) => Array.from({ length: count }, (_, i) => bot(`b${i}`, "active"));
const ids = (keys: BotKey[]) => keys.map((k) => (k.kind === "bot" ? k.bot.id : k.kind));

describe("page size", () => {
  it.each([
    [0, 10, 1],
    [10, 10, 1],
    [11, 9, 2],
    [18, 9, 2],
    [19, 9, 3],
  ])("%i bots: %i per page, %i pages", (count, size, pages) => {
    expect(botsPerPage(count)).toBe(size);
    expect(pageCount(count)).toBe(pages);
  });
});

describe("buildPage", () => {
  it("fills Keys 5 to 14 with bots and empty keys for 3 bots", () => {
    const page = buildPage(bots(3), 0);
    expect(page.keys.map((k) => k.key)).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(ids(page.keys)).toEqual([
      "b0",
      "b1",
      "b2",
      "empty",
      "empty",
      "empty",
      "empty",
      "empty",
      "empty",
      "empty",
    ]);
    expect(page.count).toBe(1);
  });

  it("uses all 10 keys for exactly 10 bots and shows no Next Page", () => {
    const page = buildPage(bots(10), 0);
    expect(page.keys.every((k) => k.kind === "bot")).toBe(true);
  });

  it("shows 9 bots and Next Page 1/2 on Key 14 for 11 bots", () => {
    const page = buildPage(bots(11), 0);
    expect(page.keys).toHaveLength(10);
    expect(page.keys[9]).toEqual({ key: 14, kind: "next-page", label: "1/2" });
    expect(ids(page.keys).slice(0, 9)).toEqual(bots(9).map((b) => b.id));
  });

  it("shows the rest on page 2 and pads with empty keys", () => {
    const page = buildPage(bots(11), 1);
    expect(ids(page.keys).slice(0, 3)).toEqual(["b9", "b10", "empty"]);
    expect(page.keys[9]).toMatchObject({ key: 14, label: "2/2" });
  });

  it("clamps a page number that is out of range", () => {
    expect(buildPage(bots(11), 7).index).toBe(1);
    expect(buildPage(bots(11), -2).index).toBe(0);
    expect(buildPage(bots(2), 3).index).toBe(0);
  });

  it("cycles pages and goes back to the first", () => {
    const sorted = bots(20);
    expect(pageCount(20)).toBe(3);
    expect(nextPageIndex(buildPage(sorted, 0))).toBe(1);
    expect(nextPageIndex(buildPage(sorted, 2))).toBe(0);
    expect(nextPageIndex(buildPage(bots(2), 0))).toBe(0);
  });
});
