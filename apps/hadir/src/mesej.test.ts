// Message files of Hadir (R1, R14): BM and EN have the same keys and the same ICU arguments, every key the code uses
// exists, and every key of the design's "Error keys" line is present. No wording is asserted.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JENIS_KEADAAN, type KeadaanDaftar, mesejKeadaan } from "./domain/borangKod";

type Pokok = { [kunci: string]: string | Pokok };

const baca = (nama: string): Pokok =>
  JSON.parse(readFileSync(new URL(`../mesej/${nama}.json`, import.meta.url), "utf8"));

function ratakan(pokok: Pokok, awalan = ""): Map<string, unknown> {
  const hasil = new Map<string, unknown>();
  for (const [k, v] of Object.entries(pokok)) {
    const nama = awalan === "" ? k : `${awalan}.${k}`;
    if (typeof v === "object" && v !== null) {
      for (const [k2, v2] of ratakan(v, nama)) hasil.set(k2, v2);
    } else hasil.set(nama, v);
  }
  return hasil;
}

const ms = ratakan(baca("ms"));
const en = ratakan(baca("en"));

/** Names of the ICU arguments of a message, including those inside plural and select branches (`{n, plural, one {# x}}`). */
function argumen(mesej: string): string[] {
  const nama = new Set<string>();
  for (const m of mesej.matchAll(/\{\s*([A-Za-z_]\w*)\s*(?=[,}])/g)) nama.add(m[1] as string);
  return [...nama].sort();
}

/** The "Error keys" line of the design (spec, not owner data). */
const kunciRalatReka = [
  "tidakDijumpai",
  "sesiDitutup",
  "belumMula",
  "kodSalah",
  "terkunci",
  "sibuk",
  "tidakBolehUbah",
  "sesi.tajuk",
  "sesi.jenis",
  "sesi.panjang",
  "sesi.jangkaan",
  "manual.bukanAhli",
  "manual.sudahLepas",
  "manual.tidakWujud",
  "tetapan.umum",
  "tetapan.panjangKod",
  "tetapan.saatPutaran",
  "tetapan.grace",
  "tetapan.hadSalah",
  "tetapan.saatKunci",
  "tetapan.lewatMinit",
  "tetapan.panjangSesi",
  "tetapan.jenis",
  "tetapan.jenisDiguna",
  "tetapan.peranan",
  "tetapan.saatDenyut",
  "tetapan.hariTandaManual",
].map((k) => `ralat.hadir.${k}`);

const kunciStatusReka = [
  "berjaya",
  "sudahHadir",
  "hadir",
  "lewat",
  "dibuka",
  "ditutup",
  "tidakTerkini",
  "menungguKod",
].map((k) => `status.hadir.${k}`);

/** Every `ralat.hadir.*` and `status.hadir.*` string literal in non-test source files under `src`. */
function kunciDalamKod(): Map<string, string> {
  const dasar = new URL("./", import.meta.url);
  const hasil = new Map<string, string>();
  for (const fail of readdirSync(dasar, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(fail) || /\.test\.tsx?$/.test(fail)) continue;
    const teks = readFileSync(new URL(fail, dasar), "utf8");
    for (const m of teks.matchAll(/["'`]((?:ralat|status)\.hadir\.[A-Za-z0-9.]*[A-Za-z0-9])["'`]/g)) {
      hasil.set(m[1] as string, fail);
    }
  }
  return hasil;
}

describe("mesej Hadir", () => {
  it("ms and en have the same keys and no empty value", () => {
    expect([...ms.keys()].sort()).toEqual([...en.keys()].sort());
    for (const [nama, fail] of [
      ["ms", ms],
      ["en", en],
    ] as const) {
      for (const [k, v] of fail) {
        expect(typeof v, `${nama}: ${k}`).toBe("string");
        expect((v as string).trim(), `${nama}: ${k}`).not.toBe("");
      }
    }
  });

  it("every ralat.hadir.* and status.hadir.* key used in the code exists in both files", () => {
    const guna = kunciDalamKod();
    expect(guna.size).toBeGreaterThan(0);
    for (const [k, fail] of guna) {
      expect(ms.has(k), `ms is missing ${k} (used in ${fail})`).toBe(true);
      expect(en.has(k), `en is missing ${k} (used in ${fail})`).toBe(true);
    }
  });

  it("every key of the design is present in both files", () => {
    for (const k of [...kunciRalatReka, ...kunciStatusReka]) {
      expect(ms.has(k), `ms is missing ${k}`).toBe(true);
      expect(en.has(k), `en is missing ${k}`).toBe(true);
    }
  });

  it("each key has the same ICU arguments in ms and en", () => {
    for (const [k, v] of ms) {
      expect(argumen(en.get(k) as string), k).toEqual(argumen(v as string));
    }
  });

  it("the R7/R8 refusal messages differ from each other in each locale (R14)", () => {
    const kunci = [
      ...["tidakDijumpai", "sesiDitutup", "belumMula", "kodSalah", "terkunci", "sibuk"].map((k) => `ralat.hadir.${k}`),
      "status.hadir.sudahHadir",
    ];
    for (const [nama, fail] of [
      ["ms", ms],
      ["en", en],
    ] as const) {
      const nilai = kunci.map((k) => fail.get(k) as string);
      expect(new Set(nilai).size, `${nama}: two refusal keys share one text`).toBe(kunci.length);
    }
  });

  it("the lockout message carries saat and the already-marked message carries pada", () => {
    for (const fail of [ms, en]) {
      expect(argumen(fail.get("ralat.hadir.terkunci") as string)).toContain("saat");
      expect(argumen(fail.get("status.hadir.sudahHadir") as string)).toContain("pada");
    }
  });
});

// ---- R14: every refusal of R7 and R8 has its own key, in both languages, in text and never as a raw error ----

const BAKI_CONTOH = 7;

/** One sample state per `jenis`; typed as a Record so a new `jenis` cannot be left out. */
const contohKeadaan: Record<(typeof JENIS_KEADAAN)[number], KeadaanDaftar> = {
  berjaya: { jenis: "berjaya", pada: "t", status: "hadir" },
  sudahHadir: { jenis: "sudahHadir", pada: "t" },
  kodSalah: { jenis: "kodSalah" },
  terkunci: { jenis: "terkunci", saat: BAKI_CONTOH },
  ditutup: { jenis: "ditutup" },
  belumMula: { jenis: "belumMula" },
  sibuk: { jenis: "sibuk" },
  tidakTersedia: { jenis: "tidakTersedia" },
  gagalUmum: { jenis: "gagalUmum" },
};

const kunciKeadaan = (jenis: (typeof JENIS_KEADAAN)[number]): string =>
  mesejKeadaan(contohKeadaan[jenis], BAKI_CONTOH).kunci;

/** The namespace the shared layout reads for a non-member, taken from the layout the app really mounts. */
function ruangAksesLayout(): string {
  const teks = readFileSync(new URL("./kerangka/LayoutHadir.tsx", import.meta.url), "utf8");
  const m = teks.match(/ruangAkses="([^"]+)"/);
  if (m === null) throw new Error("LayoutHadir.tsx names no ruangAkses");
  return m[1] as string;
}

/** True when some non-test source file names this namespace as a string literal (the key is really used). */
function ruangDipakai(ruang: string): boolean {
  const dasar = new URL("./", import.meta.url);
  return readdirSync(dasar, { recursive: true, encoding: "utf8" }).some(
    (fail) =>
      /\.tsx?$/.test(fail) &&
      !/\.test\.tsx?$/.test(fail) &&
      readFileSync(new URL(fail, dasar), "utf8").includes(`"${ruang}"`),
  );
}

/** Each refusal R14 lists, with the key the code uses. Wrong and expired kod are ONE key on purpose (R7). */
const jadualTolak: ReadonlyArray<{ nama: string; kunci: string }> = [
  { nama: "wrong or expired kod", kunci: kunciKeadaan("kodSalah") },
  { nama: "locked out", kunci: kunciKeadaan("terkunci") },
  { nama: "sesi closed", kunci: kunciKeadaan("ditutup") },
  { nama: "sesi not started", kunci: kunciKeadaan("belumMula") },
  { nama: "already marked", kunci: kunciKeadaan("sudahHadir") },
  { nama: "not a member (layout panel)", kunci: `${ruangAksesLayout()}.tajuk` },
  { nama: "no permission (hadir.tiadaIzin panel)", kunci: "hadir.tiadaIzin.tajuk" },
  { nama: "server busy", kunci: kunciKeadaan("sibuk") },
  { nama: "unexpected failure", kunci: kunciKeadaan("gagalUmum") },
];

describe("refusal keys of R14", () => {
  const fail = [
    ["ms", ms],
    ["en", en],
  ] as const;

  it("the table names every refusal and each key exists, non-empty, in both languages", () => {
    expect(jadualTolak.length).toBe(9);
    for (const { nama, kunci } of jadualTolak) {
      for (const [bahasa, katalog] of fail) {
        const nilai = katalog.get(kunci);
        expect(typeof nilai, `${bahasa}: ${nama} -> ${kunci}`).toBe("string");
        expect((nilai as string).trim(), `${bahasa}: ${nama} -> ${kunci}`).not.toBe("");
      }
    }
  });

  it("the keys are pairwise distinct, and so are the texts within each language", () => {
    const kunci = jadualTolak.map((b) => b.kunci);
    expect(new Set(kunci).size).toBe(kunci.length);
    for (const [bahasa, katalog] of fail) {
      const teks = kunci.map((k) => katalog.get(k) as string);
      expect(new Set(teks).size, `${bahasa}: two refusals share one text`).toBe(teks.length);
    }
  });

  it("the namespaces the panels read are really used by the code", () => {
    expect(ruangDipakai(ruangAksesLayout())).toBe(true);
    expect(ruangDipakai("hadir.tiadaIzin")).toBe(true);
  });

  it("the busy and failure texts tell the person to try again, with the phrase of the catalogue", () => {
    for (const [bahasa, katalog] of fail) {
      const frasa = (katalog.get("keadaan.cubaLagi") as string).toLowerCase();
      expect(frasa, `${bahasa}: keadaan.cubaLagi`).not.toBe("");
      for (const jenis of ["sibuk", "gagalUmum"] as const) {
        const kunci = kunciKeadaan(jenis);
        expect((katalog.get(kunci) as string).toLowerCase(), `${bahasa}: ${kunci}`).toContain(frasa);
      }
    }
  });

  it("every KeadaanDaftar jenis maps through mesejKeadaan to a distinct key that exists in both languages", () => {
    const kunci = JENIS_KEADAAN.map(kunciKeadaan);
    expect(new Set(kunci).size).toBe(JENIS_KEADAAN.length);
    for (const k of kunci) {
      expect(ms.has(k), `ms is missing ${k}`).toBe(true);
      expect(en.has(k), `en is missing ${k}`).toBe(true);
    }
  });
});
