// Shared fast-check generators for the demo feature (demo design: "Correctness properties"). Tests only.
// Invented data only. No default number of the demo settings is used here: limits come from the caller.

import fc from "fast-check";
import { hariUbahJamUjian } from "../../db/ujian";

const MS_SEHARI = 86_400_000;
const BIT_V4 = 32;
const BIT_V6 = 128;
const MAKS_V4 = (1n << BigInt(BIT_V4)) - 1n;
const MAKS_V6 = (1n << BigInt(BIT_V6)) - 1n;

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

/** An instant in epoch ms across 2026-2040; a quarter of the draws sit on a day with a clock change. */
export const arbSekarang: fc.Arbitrary<number> = fc.oneof(
  { weight: 3, arbitrary: fc.integer({ min: Date.UTC(2026, 0, 1), max: Date.UTC(2040, 0, 1) }) },
  {
    weight: 1,
    arbitrary: fc
      .tuple(fc.constantFrom(...hariUbahJamUjian), fc.integer({ min: 0, max: MS_SEHARI - 1 }))
      .map(([hari, ms]) => Date.parse(`${hari}T00:00:00Z`) + ms),
  },
);

// ---------------------------------------------------------------------------
// Addresses and ranges. `nilai` is the number the text stands for, so a test can build its own reference model.
// ---------------------------------------------------------------------------

export type KeluargaIp = 4 | 6;

export interface IpBernilai {
  /** The family the text is written in (a mapped address is written as IPv6). */
  keluarga: KeluargaIp;
  nilai: bigint;
  teks: string;
}

export interface CidrBernilai {
  keluarga: KeluargaIp;
  /** The base address as written; host bits may be set. */
  nilai: bigint;
  awalan: number;
  teks: string;
}

const lebarKeluarga = (k: KeluargaIp): number => (k === 4 ? BIT_V4 : BIT_V6);

function teksV4(nilai: bigint): string {
  return [24n, 16n, 8n, 0n].map((g) => String((nilai >> g) & 255n)).join(".");
}

/** IPv6 text of `nilai`: shape 0 padded groups, 1 short groups, 2 `::` for the longest zero run, 3 mapped tail when possible. */
function teksV6(nilai: bigint, bentuk: number, besar: boolean): string {
  const kumpulan = Array.from({ length: 8 }, (_, i) => Number((nilai >> BigInt((7 - i) * 16)) & 0xffffn));
  let teks: string;
  if (bentuk === 3 && nilai >> 32n === 0xffffn) {
    teks = `::ffff:${teksV4(nilai & MAKS_V4)}`;
  } else if (bentuk === 0) {
    teks = kumpulan.map((g) => g.toString(16).padStart(4, "0")).join(":");
  } else if (bentuk === 1) {
    teks = kumpulan.map((g) => g.toString(16)).join(":");
  } else {
    let mula = -1;
    let panjang = 0;
    for (let i = 0; i < 8; i++) {
      let j = i;
      while (j < 8 && kumpulan[j] === 0) j++;
      if (j - i > panjang) {
        mula = i;
        panjang = j - i;
      }
    }
    const hex = (g: number) => g.toString(16);
    teks =
      panjang === 0
        ? kumpulan.map(hex).join(":")
        : `${kumpulan.slice(0, mula).map(hex).join(":")}::${kumpulan
            .slice(mula + panjang)
            .map(hex)
            .join(":")}`;
  }
  return besar ? teks.toUpperCase() : teks;
}

/** Text of an address of the given family. `bentuk` and `besar` only matter for IPv6. */
export function teksIp(keluarga: KeluargaIp, nilai: bigint, bentuk = 2, besar = false): string {
  return keluarga === 4 ? teksV4(nilai) : teksV6(nilai, bentuk, besar);
}

const arbNilaiV4 = fc.bigInt({ min: 0n, max: MAKS_V4 });
const arbNilaiV6 = fc.oneof(
  fc.bigInt({ min: 0n, max: MAKS_V6 }),
  // IPv4-mapped values (::ffff:a.b.c.d)
  arbNilaiV4.map((v) => (0xffffn << 32n) | v),
  // many zero groups, so the `::` forms are drawn often
  fc
    .array(fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 0xffff })), { minLength: 8, maxLength: 8 })
    .map((g) => g.reduce((a, x) => (a << 16n) | BigInt(x), 0n)),
);

/** IPv4 and IPv6 addresses (compressed or not, upper or lower case, some mapped), with their numeric value. */
export const arbIpBernilai: fc.Arbitrary<IpBernilai> = fc.oneof(
  arbNilaiV4.map((nilai): IpBernilai => ({ keluarga: 4, nilai, teks: teksV4(nilai) })),
  fc
    .tuple(arbNilaiV6, fc.integer({ min: 0, max: 3 }), fc.boolean())
    .map(([nilai, bentuk, besar]): IpBernilai => ({ keluarga: 6, nilai, teks: teksV6(nilai, bentuk, besar) })),
);

/** The text of `arbIpBernilai`. */
export const arbIp: fc.Arbitrary<string> = arbIpBernilai.map((i) => i.teks);

function cidrDari(keluarga: KeluargaIp, nilai: bigint, awalan: number): CidrBernilai {
  const teks = `${teksIp(keluarga, nilai, 2, false)}/${awalan}`;
  return { keluarga, nilai, awalan, teks };
}

/** A range of either family with any prefix from 0 to the full width. */
export const arbCidrBernilai: fc.Arbitrary<CidrBernilai> = fc.oneof(
  fc.tuple(arbNilaiV4, fc.integer({ min: 0, max: BIT_V4 })).map(([n, a]) => cidrDari(4, n, a)),
  fc.tuple(arbNilaiV6, fc.integer({ min: 0, max: BIT_V6 })).map(([n, a]) => cidrDari(6, n, a)),
);

/**
 * A range built around `ip`: the same family with some low bits changed (often a match), the IPv4 family taken from the
 * low 32 bits (meets the mapped-address rule), or an unrelated range.
 */
export function arbCidrDekat(ip: IpBernilai): fc.Arbitrary<CidrBernilai> {
  const lebar = lebarKeluarga(ip.keluarga);
  const serupa = fc
    .tuple(fc.integer({ min: 0, max: lebar }), fc.bigInt({ min: 0n, max: MAKS_V6 }))
    .map(([awalan, hingar]) => {
      const bitBebas = BigInt(lebar - awalan);
      const hingarRendah = hingar & ((1n << bitBebas) - 1n);
      return cidrDari(ip.keluarga, ip.nilai ^ hingarRendah, awalan);
    });
  const v4DariBawah = fc
    .tuple(fc.integer({ min: 0, max: BIT_V4 }), fc.bigInt({ min: 0n, max: MAKS_V4 }))
    .map(([awalan, hingar]) => {
      const hingarRendah = hingar & ((1n << BigInt(BIT_V4 - awalan)) - 1n);
      return cidrDari(4, (ip.nilai & MAKS_V4) ^ hingarRendah, awalan);
    });
  // One bit inside the prefix flipped: the address is just outside the range.
  const sebelah = fc
    .integer({ min: 1, max: lebar })
    .chain((awalan) => fc.tuple(fc.constant(awalan), fc.integer({ min: 0, max: awalan - 1 })))
    .map(([awalan, bit]) => cidrDari(ip.keluarga, ip.nilai ^ (1n << BigInt(lebar - 1 - bit)), awalan));
  return fc.oneof(
    { weight: 3, arbitrary: serupa },
    { weight: 3, arbitrary: sebelah },
    { weight: 1, arbitrary: v4DariBawah },
    { weight: 1, arbitrary: arbCidrBernilai },
  );
}

/** An address inside `cidr` as the range is written: the prefix bits are kept and the host bits are drawn. */
export function arbIpDalam(cidr: CidrBernilai): fc.Arbitrary<IpBernilai> {
  const lebar = lebarKeluarga(cidr.keluarga);
  const bitBebas = BigInt(lebar - cidr.awalan);
  const rendah = (1n << bitBebas) - 1n;
  return fc
    .tuple(fc.bigInt({ min: 0n, max: rendah }), fc.integer({ min: 0, max: 3 }), fc.boolean())
    .map(([hingar, bentuk, besar]) => {
      const nilai = (cidr.nilai & ~rendah) | hingar;
      return { keluarga: cidr.keluarga, nilai, teks: teksIp(cidr.keluarga, nilai, bentuk, besar) };
    });
}

/** A list of trusted-proxy ranges, as the text found in settings. */
export const arbProksi: fc.Arbitrary<string[]> = fc.array(
  arbCidrBernilai.map((c) => c.teks),
  { maxLength: 6 },
);

/** A header value as an attacker may send it: garbage, lists, spaces, ports, zone ids, control characters, very long. */
export const arbKepala: fc.Arbitrary<string> = fc.oneof(
  fc.string(),
  fc.string({ unit: "binary" }),
  fc.constantFrom(
    "",
    " ",
    ",",
    ", ,",
    "unknown",
    "null",
    "[::1]",
    "[::1]:443",
    "1.2.3.4:443",
    "fe80::1%eth0",
    "::ffff:1.2.3.4:80",
    "1.2.3",
    "1.2.3.4.5",
    "256.1.1.1",
    "01.2.3.4",
    "1.2.3.4/32",
    ":::",
    "1::2::3",
    "0x7f.0.0.1",
    "2130706433",
    "1.2.3.4\n",
    "\r\n",
    "\u0000",
  ),
  fc.array(arbIp, { minLength: 1, maxLength: 5 }).map((a) => a.join(", ")),
  arbIp.map((i) => ` ${i} `),
  arbIp.map((i) => `${i}:${8080}`),
  fc.constantFrom(5_000, 70_000).map((n) => "1".repeat(n)),
);

// ---------------------------------------------------------------------------
// Operations (symbolic; the runner that executes them comes with the later tasks)
// ---------------------------------------------------------------------------

export type OperasiDemo =
  | {
      jenis: "mula";
      aplikasi: "tempah" | "hadir";
      /** One of the button keys passed to `arbOperasi`. */
      butang: string;
      /** True: the request carries the session of the visitor's last start. */
      denganSesi: boolean;
      /** Index of a client address in a small pool, so one address starts several times. */
      alamat: number;
    }
  | { jenis: "tindakanDalamTenan"; tenan: number; tindakan: number }
  | { jenis: "majuMasa"; ms: number }
  | { jenis: "bersih" };

export interface PilihanOperasi {
  bilAlamat?: number;
  bilTenan?: number;
  bilTindakan?: number;
  /** Largest time step in ms. */
  majuMsMaks?: number;
}

/** A sequence step. `butang` are the button keys of the loaded demo settings. */
export function arbOperasi(butang: readonly string[], pilihan: PilihanOperasi = {}): fc.Arbitrary<OperasiDemo> {
  if (butang.length === 0) throw new RangeError("arbOperasi needs at least one button key");
  const { bilAlamat = 3, bilTenan = 4, bilTindakan = 6, majuMsMaks = 3 * MS_SEHARI } = pilihan;
  return fc.oneof(
    {
      weight: 4,
      arbitrary: fc.record({
        jenis: fc.constant("mula" as const),
        aplikasi: fc.constantFrom("tempah" as const, "hadir" as const),
        butang: fc.constantFrom(...butang),
        denganSesi: fc.boolean(),
        alamat: fc.nat({ max: bilAlamat - 1 }),
      }),
    },
    {
      weight: 3,
      arbitrary: fc.record({
        jenis: fc.constant("tindakanDalamTenan" as const),
        tenan: fc.nat({ max: bilTenan - 1 }),
        tindakan: fc.nat({ max: bilTindakan - 1 }),
      }),
    },
    {
      weight: 2,
      arbitrary: fc.record({
        jenis: fc.constant("majuMasa" as const),
        ms: fc.integer({ min: 1, max: majuMsMaks }),
      }),
    },
    { weight: 1, arbitrary: fc.constant({ jenis: "bersih" as const }) },
  );
}

// ---------------------------------------------------------------------------
// Template shapes (counts only; the data itself is built by the seed functions)
// ---------------------------------------------------------------------------

export interface BentukTemplat {
  /** Members by role. At least one pentadbir and one staf, so both demo buttons have a user. */
  ahli: { pentadbir: number; staf: number; pengguna: number };
  tempah: { sumber: number; tempahan: number };
  /** One entry per sesi: how many check-ins it holds. The last sesi is the open one (the seed schema asks for exactly one). */
  hadir: { kehadiran: number[] };
}

/** Small template shapes inside what the Tempah and Hadir seed schemas accept. */
export const arbTemplat: fc.Arbitrary<BentukTemplat> = fc
  .record({
    pentadbir: fc.integer({ min: 1, max: 2 }),
    staf: fc.integer({ min: 1, max: 3 }),
    pengguna: fc.integer({ min: 0, max: 8 }),
  })
  .chain((ahli) =>
    fc.record({
      ahli: fc.constant(ahli),
      tempah: fc.record({ sumber: fc.integer({ min: 1, max: 4 }), tempahan: fc.integer({ min: 0, max: 6 }) }),
      hadir: fc.record({
        kehadiran: fc.array(fc.integer({ min: 0, max: ahli.pentadbir + ahli.staf + ahli.pengguna }), {
          minLength: 1,
          maxLength: 4,
        }),
      }),
    }),
  );
