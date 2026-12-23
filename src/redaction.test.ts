import { describe, expect, it } from "vitest";
import { redact } from "./redaction.js";

// Build fake secrets at run time so that secret scanners do not flag this file.
const FAKE_CLASSIC_PAT = `${"ghp"}_${"A1b2C3d4E5".repeat(4)}`;
const FAKE_FINE_PAT = `${"github_pat"}_${"x9Y8z7W6v5".repeat(3)}`;
const FAKE_BEARER = `Bearer ${"fakeBearerValue123"}`;

describe("redact", () => {
  it("removes a classic GitHub PAT from a log line", () => {
    const log = `clone failed for ${FAKE_CLASSIC_PAT} on gist`;
    const result = redact(log);
    expect(result).not.toContain(FAKE_CLASSIC_PAT);
    expect(result).toBe("clone failed for [REDACTED] on gist");
  });

  it("removes a fine-grained GitHub PAT", () => {
    expect(redact(`using ${FAKE_FINE_PAT}`)).toBe("using [REDACTED]");
  });

  it("removes an Authorization header value", () => {
    const result = redact(`Authorization: ${FAKE_BEARER}`);
    expect(result).not.toContain("fakeBearerValue123");
  });

  it("removes key-value tokens", () => {
    expect(redact("token=abc123def api_key: zzz999")).toBe("[REDACTED] [REDACTED]");
  });

  it("removes a Basic credential in an Authorization header", () => {
    expect(redact("Authorization: Basic dXNlcjpwYXNzd29yZA==")).toBe("Authorization: [REDACTED]");
  });

  it("keeps prose that starts with the word Basic", () => {
    const log = "Basic configuration loaded";
    expect(redact(log)).toBe(log);
  });

  it("keeps a log that has no secret unchanged", () => {
    const log = "poll ok: 3 bots running, 0 failed";
    expect(redact(log)).toBe(log);
  });

  it("leaves no secret pattern in a multi-line sample log", () => {
    const log = [
      "start",
      `auth ${FAKE_CLASSIC_PAT}`,
      `header Authorization: ${FAKE_BEARER}`,
      "password=hunter2",
      "end",
    ].join("\n");
    const result = redact(log);
    expect(result).not.toMatch(/gh[pousr]_[A-Za-z0-9]{36,}/);
    expect(result).not.toMatch(/github_pat_/);
    expect(result).not.toContain("fakeBearerValue123");
    expect(result).not.toContain("hunter2");
    expect(result.split("\n")[0]).toBe("start");
  });
});
