import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { cariAkar } from "./akar";

const sini = dirname(fileURLToPath(import.meta.url));
const sementara: string[] = [];

afterEach(async () => {
  while (sementara.length) await rm(sementara.pop() as string, { recursive: true, force: true });
});

describe("cariAkar", () => {
  it("finds the folder with pnpm-workspace.yaml above the start folder", async () => {
    const akar = await mkdtemp(join(tmpdir(), "rangka-akar-"));
    sementara.push(akar);
    await writeFile(join(akar, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
    const dalam = join(akar, "a", "b");
    await mkdir(dalam, { recursive: true });
    expect(cariAkar(dalam)).toBe(akar);
  });

  it("finds the real repo root from this file", () => {
    expect(existsSync(join(cariAkar(sini), "pnpm-workspace.yaml"))).toBe(true);
  });

  it("throws when no workspace file exists above", async () => {
    const kosong = await mkdtemp(join(tmpdir(), "rangka-kosong-"));
    sementara.push(kosong);
    expect(() => cariAkar(kosong)).toThrow(/pnpm-workspace\.yaml/);
  });
});
