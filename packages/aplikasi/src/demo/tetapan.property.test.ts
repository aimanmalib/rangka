// Property test of the demo settings (demo R8): single mutations of a valid settings object are accepted iff an
// independent predicate, written here from the R8 rules, says so. Bounds come from the defaults file; Node's `net`
// is the oracle for "is this an address range". Validates demo R8.

import { isIPv4, isIPv6 } from "node:net";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { hadDemoLalai, namaRahsiaDemo, tetapanDemo, tetapanDemoLalai } from "./tetapan";

const had = hadDemoLalai;
const peranMenurutRangka = ["pentadbir", "staf", "pengguna"];
const rahsiaSah = "Zq9!".repeat(Math.ceil(had.rahsiaPanjangMin / 4)).slice(0, had.rahsiaPanjangMin);

type Objek = Record<string, unknown>;
const adalahObjek = (x: unknown): x is Objek => typeof x === "object" && x !== null && !Array.isArray(x);
const bulat = (x: unknown, j: { min: number; maks: number }): boolean =>
  typeof x === "number" && Number.isInteger(x) && x >= j.min && x <= j.maks;
const samaKunci = (o: Objek, kunci: string[]): boolean =>
  Object.keys(o).length === kunci.length && kunci.every((k) => k in o);

function julatSah(x: unknown): boolean {
  if (typeof x !== "string") return false;
  const bahagian = x.split("/");
  if (bahagian.length !== 2) return false;
  const [ip = "", awalan = ""] = bahagian;
  if (ip.includes("%") || !/^(0|[1-9][0-9]*)$/.test(awalan)) return false;
  if (isIPv4(ip)) return Number(awalan) <= 32;
  return isIPv6(ip) && Number(awalan) <= 128;
}

function butangSah(x: unknown): boolean {
  return (
    adalahObjek(x) &&
    samaKunci(x, ["kunci", "peranan", "label"]) &&
    typeof x.kunci === "string" &&
    /^[a-z0-9-]+$/.test(x.kunci) &&
    typeof x.peranan === "string" &&
    peranMenurutRangka.includes(x.peranan) &&
    typeof x.label === "string" &&
    x.label.length > 0
  );
}

const kunciAtas = [
  "hidup",
  "umurJam",
  "awalanSlug",
  "panjangRawakByte",
  "domainEmel",
  "had",
  "bilTenanMaks",
  "proksiDipercayai",
  "butang",
  "daftarAwam",
];

/** Independent host-name rule: at least two dot-separated labels of 1 to 63 of a-z, 0-9, `-` (not first or last), 253 in all. */
function domainSah(x: unknown): boolean {
  if (typeof x !== "string" || x.length > 253) return false;
  const label = x.split(".");
  if (label.length < 2) return false;
  return label.every(
    (l) =>
      l.length >= 1 &&
      l.length <= 63 &&
      [...l].every((c) => (c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c === "-") &&
      !l.startsWith("-") &&
      !l.endsWith("-"),
  );
}

/** The R8 rules, from the spec text and the bounds file, with no code of the loader. */
function sahMenurutAturan(o: Objek): boolean {
  if (!samaKunci(o, kunciAtas)) return false;
  const { awalanSlug, panjangRawakByte, butang } = o;
  if (typeof o.hidup !== "boolean" || typeof o.daftarAwam !== "boolean") return false;
  if (!domainSah(o.domainEmel)) return false;
  if (!bulat(o.umurJam, had.umurJam) || !bulat(o.bilTenanMaks, had.bilTenanMaks)) return false;
  if (!bulat(panjangRawakByte, had.panjangRawakByte)) return false;
  if (typeof awalanSlug !== "string") return false;
  if (awalanSlug.length < had.awalanSlug.min || awalanSlug.length > had.awalanSlug.maks) return false;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(awalanSlug)) return false;
  const panjangSlug = awalanSlug.length + Math.ceil(((panjangRawakByte as number) * 8) / 5);
  if (panjangSlug < had.panjangSlug.min || panjangSlug > had.panjangSlug.maks) return false;
  const hadO = o.had;
  if (!adalahObjek(hadO) || !samaKunci(hadO, ["permulaan", "tetingkapMinit"])) return false;
  if (!bulat(hadO.permulaan, had.permulaan) || !bulat(hadO.tetingkapMinit, had.tetingkapMinit)) return false;
  if (!Array.isArray(o.proksiDipercayai) || !o.proksiDipercayai.every(julatSah)) return false;
  if (!Array.isArray(butang) || !butang.every(butangSah)) return false;
  if (o.hidup && butang.length === 0) return false;
  const kunci = butang.map((b) => (b as Objek).kunci);
  return new Set(kunci).size === kunci.length;
}

const dasar = JSON.parse(JSON.stringify(tetapanDemoLalai)) as Objek;
type Julat = { min: number; maks: number };
const pertengahan = (j: Julat) => Math.floor((j.min + j.maks) / 2);
const nomborCalon = (j: Julat) => [j.min - 1, j.min, pertengahan(j), j.maks, j.maks + 1, 1.5, "10"];
const butangBaik = { kunci: "satu", peranan: "staf", label: "demo.cubaGuru" };
const awalanCalon = [
  "demo-",
  "a",
  "x".repeat(had.awalanSlug.maks),
  "x".repeat(had.awalanSlug.maks + 1),
  "",
  "Demo-",
  "-demo",
  "demo_",
  "d d",
  "0-",
  5,
];

/** One entry per partial override. Each is a small change to a valid object (some also valid, some not). */
const calon: Objek[] = [
  ...nomborCalon(had.umurJam).map((umurJam) => ({ umurJam })),
  ...nomborCalon(had.panjangRawakByte).map((panjangRawakByte) => ({ panjangRawakByte })),
  ...nomborCalon(had.bilTenanMaks).map((bilTenanMaks) => ({ bilTenanMaks })),
  ...nomborCalon(had.permulaan).map((permulaan) => ({ had: { permulaan } })),
  ...nomborCalon(had.tetingkapMinit).map((tetingkapMinit) => ({ had: { tetingkapMinit } })),
  ...awalanCalon.map((awalanSlug) => ({ awalanSlug })),
  { awalanSlug: "a".repeat(had.awalanSlug.maks), panjangRawakByte: had.panjangRawakByte.maks },
  { awalanSlug: "a".repeat(had.awalanSlug.maks), panjangRawakByte: had.panjangRawakByte.min },
  ...[
    [],
    ["10.0.0.0/8"],
    ["::1/128"],
    ["::ffff:0:0/96"],
    ["2001:db8::/32"],
    ["10.0.0.0/33"],
    ["::/129"],
    ["1.2.3.4"],
    ["abc/8"],
    ["10.0.0.0/08"],
    ["fe80::1%eth0/64"],
    ["10.0.0.0/8", "bukan alamat/8"],
    [1],
    "10.0.0.0/8",
  ].map((proksiDipercayai) => ({ proksiDipercayai })),
  ...[
    [],
    [butangBaik],
    [butangBaik, { ...butangBaik, kunci: "dua", peranan: "pentadbir" }],
    [butangBaik, butangBaik],
    [{ ...butangBaik, peranan: "admin" }],
    [{ ...butangBaik, label: "" }],
    [{ ...butangBaik, kunci: "Satu" }],
    [{ ...butangBaik, lebih: 1 }],
    ["satu"],
    {},
  ].map((butang) => ({ butang })),
  { hidup: false, butang: [] },
  { hidup: false, butang: [butangBaik, butangBaik] },
  { hidup: true, butang: [] },
  ...[true, false, "true", 1, null].map((hidup) => ({ hidup })),
  ...[true, false, "no", 1].map((daftarAwam) => ({ daftarAwam })),
  ...[
    "demo.invalid",
    "contoh.test",
    "a.b",
    "a-b.c-d.example",
    "a".repeat(63).concat(".test"),
    "a".repeat(64).concat(".test"),
    `${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.test`,
    `${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(20)}.test`,
    "localhost",
    "Demo.Invalid",
    "demo..invalid",
    ".demo.invalid",
    "demo.invalid.",
    "-demo.invalid",
    "demo-.invalid",
    "demo_x.invalid",
    "demo invalid",
    "user@demo.invalid",
    "demo.invalid/x",
    "",
    5,
    null,
  ].map((domainEmel) => ({ domainEmel })),
  { lain: 1 },
  { had: { lain: 1 } },
  { had: 5 },
  { had: { permulaan: pertengahan(had.permulaan), tetingkapMinit: pertengahan(had.tetingkapMinit) } },
];

function gabung(ganti: Objek): Objek {
  const hadGanti = ganti.had;
  let hadAkhir: unknown = dasar.had;
  if ("had" in ganti) hadAkhir = adalahObjek(hadGanti) ? { ...(dasar.had as Objek), ...hadGanti } : hadGanti;
  return { ...dasar, ...ganti, had: hadAkhir };
}

function cuba(ganti: Objek): { diterima: boolean; hasil?: unknown } {
  try {
    const { tetapan } = tetapanDemo({
      konfig: { tetapan: { tetapanDemo: ganti } },
      env: { [namaRahsiaDemo]: rahsiaSah },
      log: () => {},
    });
    return { diterima: true, hasil: tetapan };
  } catch {
    return { diterima: false };
  }
}

const MASA_HAD = 30_000;

describe("settings schema (property)", { timeout: MASA_HAD }, () => {
  it("the pool of changes holds both valid and invalid cases, each at least a fifth", () => {
    const sah = calon.filter((c) => sahMenurutAturan(gabung(c))).length;
    expect(sah / calon.length).toBeGreaterThanOrEqual(0.2);
    expect(1 - sah / calon.length).toBeGreaterThanOrEqual(0.2);
  });

  it("accepts a change iff the independent predicate holds, and an accepted result is the merged object", () => {
    let diterima = 0;
    let ditolak = 0;
    fc.assert(
      fc.property(fc.constantFrom(...calon), (ganti) => {
        const jangka = sahMenurutAturan(gabung(ganti));
        const keputusan = cuba(ganti);
        expect(keputusan.diterima).toBe(jangka);
        if (keputusan.diterima) {
          diterima++;
          expect(keputusan.hasil).toEqual(gabung(ganti));
        } else {
          ditolak++;
        }
      }),
      { numRuns: 200 },
    );
    expect(diterima / (diterima + ditolak)).toBeGreaterThanOrEqual(0.2);
    expect(ditolak / (diterima + ditolak)).toBeGreaterThanOrEqual(0.2);
  });

  it("combines two changes the same way", () => {
    fc.assert(
      fc.property(fc.constantFrom(...calon), fc.constantFrom(...calon), (a, b) => {
        const hadA = a.had;
        const hadB = b.had;
        const hadGabung = adalahObjek(hadA) && adalahObjek(hadB) ? { had: { ...hadA, ...hadB } } : {};
        const ganti = { ...a, ...b, ...hadGabung };
        expect(cuba(ganti).diterima).toBe(sahMenurutAturan(gabung(ganti)));
      }),
      { numRuns: 300 },
    );
  });
});

describe("secret (property)", { timeout: MASA_HAD }, () => {
  // Symbols only, so the log line (letters, digits, `_` and `:`) cannot hold a secret by coincidence.
  const arbRahsia = fc.option(fc.stringMatching(/^[!#%&*+=?@^~]{0,80}$/), { nil: undefined });

  it("the demo is on iff it was asked for and the secret is long enough; the log line never holds the secret", () => {
    fc.assert(
      fc.property(arbRahsia, fc.boolean(), (rahsia, hidup) => {
        const log = vi.fn<(baris: string) => void>();
        const hasil = tetapanDemo({
          konfig: { tetapan: { tetapanDemo: { hidup } } },
          env: { [namaRahsiaDemo]: rahsia },
          log,
        });
        const cukup = rahsia !== undefined && rahsia.length >= had.rahsiaPanjangMin;
        expect(hasil.tetapan.hidup).toBe(hidup && cukup);
        expect(hasil.rahsia).toBe(hidup && cukup ? rahsia : null);
        expect(log).toHaveBeenCalledTimes(hidup && !cukup ? 1 : 0);
        for (const [baris] of log.mock.calls) {
          if (rahsia !== undefined && rahsia.length > 0) expect(baris).not.toContain(rahsia);
        }
        if (rahsia !== undefined && rahsia.length > 0) expect(JSON.stringify(hasil.tetapan)).not.toContain(rahsia);
      }),
      { numRuns: 300 },
    );
  });
});
