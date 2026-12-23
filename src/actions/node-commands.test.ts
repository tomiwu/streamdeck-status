import { describe, expect, it } from "vitest";
import { type ExecFileLike, createExecFileRunner } from "./node-commands.js";

describe("createExecFileRunner", () => {
  it("passes the program and the arguments without change", async () => {
    const seen: unknown[] = [];
    const exec: ExecFileLike = (file, args, done) => {
      seen.push([file, args]);
      done(null);
    };
    await createExecFileRunner(exec).run("open", ["a b;c"]);
    expect(seen).toEqual([["open", ["a b;c"]]]);
  });

  it("rejects when the program fails", async () => {
    const exec: ExecFileLike = (_file, _args, done) => done(new Error("exit 1"));
    await expect(createExecFileRunner(exec).run("open", [])).rejects.toThrow("exit 1");
  });
});
