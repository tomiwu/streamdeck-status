import { describe, expect, it } from "vitest";
import { memoryFs } from "./fakes.js";
import { FileStatusSource } from "./file-source.js";
import { serializeSnapshot } from "./snapshot.js";
import type { StatusSnapshot } from "./types.js";

const SNAPSHOT: StatusSnapshot = {
  version: 1,
  generatedAt: "2026-12-23T12:00:00.000Z",
  bots: [],
  loops: [],
  alerts: [],
};

describe("FileStatusSource", () => {
  it("reads a snapshot from a file", async () => {
    const fs = memoryFs({ "/tmp/status.json": serializeSnapshot(SNAPSHOT) });
    expect(await new FileStatusSource(fs, "/tmp/status.json").read()).toEqual(SNAPSHOT);
  });

  it("fails when the file is missing", async () => {
    await expect(new FileStatusSource(memoryFs({}), "/tmp/none.json").read()).rejects.toThrow(
      "does not exist",
    );
  });
});
