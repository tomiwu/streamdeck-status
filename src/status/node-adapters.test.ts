import { describe, expect, it } from "vitest";
import { type FsApi, createNodeBoxFs, createPidChecker } from "./node-adapters.js";

function errorWithCode(code: string): Error {
  return Object.assign(new Error(code), { code });
}

function failingApi(code: string): FsApi {
  return {
    readdir: async () => {
      throw errorWithCode(code);
    },
    readFile: async () => {
      throw errorWithCode(code);
    },
  };
}

describe("createNodeBoxFs", () => {
  it("passes through names and text", async () => {
    const fs = createNodeBoxFs({ readdir: async () => ["a"], readFile: async () => "text" });
    expect(await fs.listDir("/d")).toEqual(["a"]);
    expect(await fs.readText("/d/a")).toBe("text");
  });

  it("treats a missing path as empty", async () => {
    for (const code of ["ENOENT", "ENOTDIR"]) {
      const fs = createNodeBoxFs(failingApi(code));
      expect(await fs.listDir("/d")).toEqual([]);
      expect(await fs.readText("/d/a")).toBeUndefined();
    }
  });

  it("passes on other errors", async () => {
    const fs = createNodeBoxFs(failingApi("EACCES"));
    await expect(fs.listDir("/d")).rejects.toThrow("EACCES");
    await expect(fs.readText("/d/a")).rejects.toThrow("EACCES");
  });

  it("passes on an error without a code", async () => {
    const api: FsApi = {
      readdir: () => Promise.reject(null),
      readFile: () => Promise.reject(null),
    };
    await expect(createNodeBoxFs(api).listDir("/d")).rejects.toBeNull();
  });
});

describe("createPidChecker", () => {
  it("is true when the signal works", () => {
    expect(createPidChecker(() => true)(5)).toBe(true);
  });

  it("is true when the process belongs to another user", () => {
    const kill = () => {
      throw errorWithCode("EPERM");
    };
    expect(createPidChecker(kill)(5)).toBe(true);
  });

  it("is false when the process does not exist", () => {
    const kill = () => {
      throw errorWithCode("ESRCH");
    };
    expect(createPidChecker(kill)(5)).toBe(false);
  });
});
