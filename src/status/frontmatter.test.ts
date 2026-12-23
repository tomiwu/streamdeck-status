import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./frontmatter.js";

describe("parseMarkdown", () => {
  it("reads fields and body", () => {
    const result = parseMarkdown("---\nState: working\nname: 'Bot A'\n---\n# Title\ntext");
    expect(result.fields).toEqual({ state: "working", name: "Bot A" });
    expect(result.body).toBe("# Title\ntext");
  });

  it("gives no fields when there is no frontmatter", () => {
    expect(parseMarkdown("just text")).toEqual({ fields: {}, body: "just text" });
  });

  it("gives no fields when the frontmatter is not closed", () => {
    const result = parseMarkdown("---\nstate: working\nno end");
    expect(result.fields).toEqual({});
  });

  it("skips lines that are not fields and handles CRLF", () => {
    const result = parseMarkdown("---\r\nnot a field\r\nstate: idle\r\n---\r\nbody");
    expect(result.fields).toEqual({ state: "idle" });
    expect(result.body).toBe("body");
  });

  it("accepts a closing delimiter with trailing spaces", () => {
    const result = parseMarkdown("---\nstate: idle\n---  \nbody");
    expect(result.fields).toEqual({ state: "idle" });
    expect(result.body).toBe("body");
  });

  it("gives empty output for empty text", () => {
    expect(parseMarkdown("")).toEqual({ fields: {}, body: "" });
  });
});
