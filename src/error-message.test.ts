import { describe, expect, it } from "vitest";
import { errorMessage } from "./error-message.js";

describe("errorMessage", () => {
  it("gives the message of an Error", () => {
    expect(errorMessage(new Error("broken"))).toBe("broken");
  });

  it("gives the text of a value that is not an Error", () => {
    expect(errorMessage("plain text")).toBe("plain text");
    expect(errorMessage(42)).toBe("42");
  });
});
