import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ciptaSkrin, type InputCiptaSkrin } from "./ciptaSkrin";

let akar = "";

const masukan = (ubah: Partial<InputCiptaSkrin> = {}): InputCiptaSkrin => ({
  aplikasi: "demo",
  skrin: "jadual-minggu",
  keperluan: ["R7", "R8"],
  tajuk: { ms: "Tajuk ujian", en: "Test heading" },
  keterangan: { ms: "Keterangan ujian.", en: "Test description." },
  ...ubah,
});

const baca = (laluan: string) => readFile(join(akar, laluan), "utf8");
const halaman = "apps/demo/src/app/[locale]/jadual-minggu/page.tsx";

beforeEach(async () => {
  akar = await mkdtemp(join(tmpdir(), "rangka-skrin-"));
  await mkdir(join(akar, "apps", "demo", "mesej"), { recursive: true });
  await writeFile(
    join(akar, "apps/demo/mesej/ms.json"),
    `${JSON.stringify({ aplikasi: { nama: "Demo" } }, null, 2)}\n`,
  );
  await writeFile(
    join(akar, "apps/demo/mesej/en.json"),
    `${JSON.stringify({ aplikasi: { nama: "Demo" } }, null, 2)}\n`,
  );
});

afterEach(async () => {
  await rm(akar, { recursive: true, force: true });
});

describe("ciptaSkrin", () => {
  it("writes the page and adds the keys to both message files in the right language", async () => {
    const hasil = await ciptaSkrin(akar, masukan());
    expect(hasil.fail).toEqual([halaman, "apps/demo/mesej/ms.json", "apps/demo/mesej/en.json"]);

    const ms = JSON.parse(await baca("apps/demo/mesej/ms.json"));
    const en = JSON.parse(await baca("apps/demo/mesej/en.json"));
    expect(ms.aplikasi).toEqual({ nama: "Demo" });
    expect(ms.skrin.jadualMinggu).toEqual({
      garis: "rangka · jadual-minggu",
      tajuk: "Tajuk ujian",
      keterangan: "Keterangan ujian.",
    });
    expect(en.skrin.jadualMinggu).toEqual({
      garis: "rangka · jadual-minggu",
      tajuk: "Test heading",
      keterangan: "Test description.",
    });
  });

  it("keeps 2-space JSON with a trailing newline", async () => {
    await ciptaSkrin(akar, masukan());
    const teks = await baca("apps/demo/mesej/ms.json");
    expect(teks.endsWith("}\n")).toBe(true);
    expect(teks).toBe(`${JSON.stringify(JSON.parse(teks), null, 2)}\n`);
  });

  it("writes a server component whose first line lists the requirement ids and holds no display text", async () => {
    await ciptaSkrin(akar, masukan());
    const sumber = await baca(halaman);
    expect(sumber.split("\n")[0]).toBe("// Screen for R7, R8 (spec rangka)");
    expect(sumber).toContain('from "@rangka/ui/kerangka"');
    expect(sumber).toContain('from "@rangka/aplikasi/kulit.module.css"');
    expect(sumber).not.toContain("../aplikasi.module.css");
    expect(sumber).toContain("setRequestLocale(locale)");
    expect(sumber).toContain('getTranslations("skrin.jadualMinggu")');
    expect(sumber).not.toContain("Tajuk ujian");
    expect(sumber).not.toContain("Test heading");
  });

  it("refuses a second call for the same screen and changes nothing", async () => {
    await ciptaSkrin(akar, masukan());
    const sebelum = await Promise.all([
      baca(halaman),
      baca("apps/demo/mesej/ms.json"),
      baca("apps/demo/mesej/en.json"),
    ]);
    await expect(ciptaSkrin(akar, masukan({ tajuk: { ms: "Lain", en: "Other" } }))).rejects.toThrow(/already exists/);
    const selepas = await Promise.all([
      baca(halaman),
      baca("apps/demo/mesej/ms.json"),
      baca("apps/demo/mesej/en.json"),
    ]);
    expect(selepas).toEqual(sebelum);
  });

  it("refuses an existing message key and writes no page", async () => {
    await writeFile(join(akar, "apps/demo/mesej/en.json"), JSON.stringify({ skrin: { jadualMinggu: { tajuk: "x" } } }));
    const sebelum = await baca("apps/demo/mesej/ms.json");
    await expect(ciptaSkrin(akar, masukan())).rejects.toThrow(/already has skrin\.jadualMinggu/);
    expect(existsSync(join(akar, halaman))).toBe(false);
    expect(await baca("apps/demo/mesej/ms.json")).toBe(sebelum);
  });

  it.each([
    ["screen with path traversal", { skrin: "../x" }],
    ["screen with a capital letter", { skrin: "Jadual" }],
    ["screen too short", { skrin: "a" }],
    ["app with a slash", { aplikasi: "demo/x" }],
    ["app that does not exist", { aplikasi: "tiada" }],
    ["empty requirement list", { keperluan: [] }],
    ["requirement id with a newline", { keperluan: ["R1\nimport x"] }],
    ["empty heading", { tajuk: { ms: " ", en: "x" } }],
  ] as [string, Partial<InputCiptaSkrin>][])("throws and writes nothing for %s", async (_nama, ubah) => {
    await expect(ciptaSkrin(akar, masukan(ubah))).rejects.toThrow();
    expect(existsSync(join(akar, "apps/demo/src"))).toBe(false);
  });
});
