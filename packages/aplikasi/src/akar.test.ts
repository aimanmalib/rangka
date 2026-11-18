import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { Db } from "@rangka/teras/pelayan";
import { afterEach, describe, expect, it, vi } from "vitest";
import { akarRepoDari, bukaDbFail } from "./akar";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("akarRepoDari", () => {
  it("goes two levels up when the cwd is apps/<name>", () => {
    vi.spyOn(process, "cwd").mockReturnValue(path.join(path.sep, "repo", "apps", "contoh"));
    expect(akarRepoDari("contoh")).toBe(path.join(path.sep, "repo"));
  });

  it("takes any other cwd as the repo root", () => {
    vi.spyOn(process, "cwd").mockReturnValue(path.join(path.sep, "repo"));
    expect(akarRepoDari("contoh")).toBe(path.join(path.sep, "repo"));
  });

  it("does not mistake another app's folder for its own", () => {
    const lain = path.join(path.sep, "repo", "apps", "lain");
    vi.spyOn(process, "cwd").mockReturnValue(lain);
    expect(akarRepoDari("contoh")).toBe(lain);
  });
});

describe("bukaDbFail", () => {
  it("creates the folder of a file URL, connects and runs sedia once with the connection", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rangka-akar-"));
    try {
      const fail = path.join(tmp, "dalam", "lagi", "ujian.db");
      const sedia = vi.fn(async (_db: Db) => {});
      const db = await bukaDbFail(`file:${fail}`, sedia);
      expect(fs.existsSync(path.dirname(fail))).toBe(true);
      expect(sedia).toHaveBeenCalledTimes(1);
      expect(sedia).toHaveBeenCalledWith(db);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("opens :memory: without touching the disk and passes errors of sedia on", async () => {
    await expect(
      bukaDbFail(":memory:", async () => {
        throw new Error("sedia gagal");
      }),
    ).rejects.toThrow("sedia gagal");
  });
});
