import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { cariAkar } from "../akar";
import { senaraiModul } from "./senaraiModul";
import { skemaTetapan } from "./skemaTetapan";

const akarNyata = cariAkar(dirname(fileURLToPath(import.meta.url)));
const sementara: string[] = [];

afterEach(async () => {
  while (sementara.length) await rm(sementara.pop() as string, { recursive: true, force: true });
});

describe("senaraiModul", () => {
  it("lists teras as a package and laman as an app, never the generator template", async () => {
    const modul = await senaraiModul(akarNyata);
    expect(modul.find((m) => m.nama === "@rangka/teras")?.jenis).toBe("pakej");
    expect(modul.find((m) => m.nama === "@rangka/laman")?.jenis).toBe("aplikasi");
    expect(modul.some((m) => m.laluan.includes("templat"))).toBe(false);
  });

  it("reads description and export keys, skips folders without package.json, sorts by path", async () => {
    const akar = await mkdtemp(join(tmpdir(), "rangka-modul-"));
    sementara.push(akar);
    const tulis = async (laluan: string, data: object) => {
      await mkdir(join(akar, laluan), { recursive: true });
      await writeFile(join(akar, laluan, "package.json"), JSON.stringify(data));
    };
    await tulis("packages/b", { name: "@x/b", description: "Pkg B", exports: { ".": "./i.ts", "./y": "./y.ts" } });
    await tulis("packages/a", { name: "@x/a" });
    await tulis("apps/c", { name: "@x/c" });
    await tulis("packages/b/templat", { name: "@x/dalam" });
    await mkdir(join(akar, "packages", "tanpa-pakej"), { recursive: true });

    const modul = await senaraiModul(akar);
    expect(modul.map((m) => m.laluan)).toEqual(["apps/c", "packages/a", "packages/b"]);
    expect(modul[2]).toEqual({
      nama: "@x/b",
      jenis: "pakej",
      laluan: "packages/b",
      keterangan: "Pkg B",
      eksport: [".", "./y"],
    });
    expect(modul[1]?.keterangan).toBe("");
    expect(modul[1]?.eksport).toEqual([]);
  });
});

describe("skemaTetapan", () => {
  it("returns a JSON schema with the settings fields and the defaults", () => {
    const { skema, lalai } = skemaTetapan();
    const properties = (skema as { properties?: Record<string, unknown> }).properties ?? {};
    expect(Object.keys(properties)).toEqual(expect.arrayContaining(["nama", "warna", "waktuOperasi"]));
    expect(typeof lalai.nama).toBe("string");
  });
});
