/**
 * demo-set-semula.test.mjs — ujian skrip tetap semula demo (demo task 9, D6, R7).
 *
 * Skrip dijalankan sebagai proses anak (node + tsx repo) pada fail DB sementara.
 * Semua lekapan dalam direktori sementara; tiada fail repo disentuh.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const requireHadir = createRequire(join(akar, "apps", "hadir", "package.json"));
const cliTsx = requireHadir.resolve("tsx/cli");
const { createClient } = requireHadir("@libsql/client");
const skrip = join(akar, "scripts", "demo-set-semula.ts");

const MASA_HAD = 300_000;

let folder;
let failDb;

/** Run the script; `env` overrides the environment of the child. */
function jalan(env = {}) {
  return spawnSync(process.execPath, [cliTsx, skrip], {
    cwd: akar,
    env: { ...process.env, RANGKA_DB_URL: `file:${failDb}`, ...env },
    encoding: "utf8",
    timeout: MASA_HAD,
  });
}

/**
 * Every table of the database as sorted JSON rows; `audit`, `demo_templat.disemai_pada` and
 * `tempahan.{id,dicipta_pada,dikemas_kini_pada}` are left out (the showcase organisation is
 * re-anchored at the reset instant; what must stay equal is room, date, slots, title, status, owner).
 */
async function tebuk() {
  const klien = createClient({ url: `file:${failDb}` });
  try {
    const senarai = await klien.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    const hasil = {};
    for (const { name } of senarai.rows) {
      if (name === "audit") continue;
      const rs = await klien.execute(`SELECT * FROM "${name}"`);
      hasil[name] = rs.rows
        .map((baris) =>
          JSON.stringify(
            Object.fromEntries(
              rs.columns
                .map((c, i) => [c, typeof baris[i] === "bigint" ? String(baris[i]) : baris[i]])
                .filter(
                  ([c]) =>
                    !(name === "demo_templat" && c === "disemai_pada") &&
                    !(name === "tempahan" && ["id", "dicipta_pada", "dikemas_kini_pada"].includes(c)),
                ),
            ),
          ),
        )
        .sort();
    }
    return hasil;
  } finally {
    klien.close();
  }
}

const SLUG_PAMERAN = "rumah-hantu-bukit-kabus";

/** Zone of the showcase organisation, read from the seed file. */
function zonPameran() {
  const benih = JSON.parse(readFileSync(join(akar, "packages", "teras", "benih.json"), "utf8"));
  const org = benih.organisasi.find((o) => o.slug === SLUG_PAMERAN);
  return org.tetapan.zonMasa;
}

/**
 * The tempahan table must hold exactly the rows of `apps/tempah/benih-rumah-hantu.json` for the showcase organisation (other
 * organisations have their own), each starting on a
 * local date (the table stores UTC `mula`, no date column) that is not before today in its zone.
 */
async function semakTempahanPameran() {
  const bilFail = JSON.parse(readFileSync(join(akar, "apps", "tempah", "benih-rumah-hantu.json"), "utf8")).tempahan
    .length;
  const zon = zonPameran();
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: zon });
  const hariIni = format.format(new Date());
  const klien = createClient({ url: `file:${failDb}` });
  try {
    const org = await klien.execute({ sql: "SELECT id FROM organisasi WHERE slug = ?", args: [SLUG_PAMERAN] });
    expect(org.rows).toHaveLength(1);
    const rs = await klien.execute({
      sql: "SELECT organisasi_id, mula FROM tempahan WHERE organisasi_id = ?",
      args: [org.rows[0][0]],
    });
    expect(rs.rows).toHaveLength(bilFail);
    for (const baris of rs.rows) {
      expect(baris[0]).toBe(org.rows[0][0]);
      const tarikh = format.format(new Date(Number(baris[1])));
      expect(tarikh >= hariIni, `${tarikh} < ${hariIni}`).toBe(true);
    }
  } finally {
    klien.close();
  }
}

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "demo-set-semula-"));
  failDb = join(folder, "rangka.db");
  // An empty file is a valid SQLite database; the script refuses to create the database itself.
  writeFileSync(failDb, "");
});

afterAll(() => {
  rmSync(folder, { recursive: true, force: true });
});

describe("demo-set-semula.ts", { timeout: MASA_HAD }, () => {
  it("runs twice with exit 0, equal tables the second time, and prints counts only", async () => {
    const satu = jalan();
    expect(satu.status, satu.stderr).toBe(0);
    const selepasSatu = await tebuk();
    expect(Object.keys(selepasSatu)).toContain("demo_templat");
    expect(selepasSatu.demo_templat).toHaveLength(3); // Tempah, the Tempah haunted house, Hadir
    expect(selepasSatu.demo_organisasi).toEqual([]);
    expect(selepasSatu.demo_had).toEqual([]);
    await semakTempahanPameran();

    const dua = jalan();
    expect(dua.status, dua.stderr).toBe(0);
    expect(await tebuk()).toEqual(selepasSatu);
    await semakTempahanPameran();

    for (const hasil of [satu, dua]) {
      const baris = hasil.stdout.trim().split("\n");
      for (const b of baris) expect(b).toMatch(/^tenan (dipadam|tertinggal): \d+$/);
      expect(hasil.stdout).not.toContain("demo-");
      expect(baris[0]).toBe("tenan dipadam: 0");
    }
  });

  it("exits 1 with one plain line on stderr when a migrations folder is missing", () => {
    const hasil = jalan({ RANGKA_MIGRASI_HADIR_DIR: join(folder, "tiada-folder") });
    expect(hasil.status).toBe(1);
    expect(hasil.stdout).toBe("");
    expect(hasil.stderr.trim().split("\n")).toHaveLength(1);
    expect(hasil.stderr).not.toContain(folder);
  });

  it("exits 1 with one plain line on stderr when the database file does not exist", () => {
    const hasil = jalan({ RANGKA_DB_URL: `file:${join(folder, "tiada.db")}` });
    expect(hasil.status).toBe(1);
    expect(hasil.stderr.trim().split("\n")).toHaveLength(1);
  });
});
