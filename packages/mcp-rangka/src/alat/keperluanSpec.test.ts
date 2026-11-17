import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { cariAkar } from "../akar";
import { keperluanSpec } from "./keperluanSpec";

const akarNyata = cariAkar(dirname(fileURLToPath(import.meta.url)));
const sementara: string[] = [];

afterEach(async () => {
  while (sementara.length) await rm(sementara.pop() as string, { recursive: true, force: true });
});

describe("keperluanSpec", () => {
  it("returns R8 of the real spec and it mentions MCP", async () => {
    const [r8] = await keperluanSpec(akarNyata, "rangka-teras", "R8");
    expect(r8?.id).toBe("R8");
    expect(r8?.tajuk.length).toBeGreaterThan(0);
    expect(r8?.teks).toContain("MCP");
  });

  it("returns all requirements when no id is given", async () => {
    const semua = await keperluanSpec(akarNyata, "rangka-teras");
    expect(semua.length).toBeGreaterThan(1);
    expect(semua.every((k) => /^R\d+$/.test(k.id))).toBe(true);
  });

  it("rejects a path traversal spec name", async () => {
    await expect(keperluanSpec(akarNyata, "../x")).rejects.toThrow(/Invalid spec name/);
  });

  it("rejects an unknown spec and an unknown id", async () => {
    await expect(keperluanSpec(akarNyata, "tiada-spec-ini")).rejects.toThrow(/Unknown spec/);
    await expect(keperluanSpec(akarNyata, "rangka-teras", "R9999")).rejects.toThrow(/Unknown requirement/);
  });

  it("splits on headings, trims bodies and stops at other headings", async () => {
    const akar = await mkdtemp(join(tmpdir(), "rangka-spec-"));
    sementara.push(akar);
    const folder = join(akar, ".kiro", "specs", "contoh");
    await mkdir(folder, { recursive: true });
    await writeFile(
      join(folder, "requirements.md"),
      "# Title\nintro\n\n## R1 — First\n\nbody one\n\n## Notes\nnot a requirement\n\n## R2 — Second\nbody two\n",
    );
    const semua = await keperluanSpec(akar, "contoh");
    expect(semua).toEqual([
      { id: "R1", tajuk: "First", teks: "body one" },
      { id: "R2", tajuk: "Second", teks: "body two" },
    ]);
  });
});
