// Helpers shared by the seed tests. Tests only. The data object is small and built here, so expectations are derived from
// it and never from the real `benih.json`. The sesi type comes from the loaded settings, whatever they are.

import type { Peranan } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import type { Acak } from "../domain/kod";
import { JENIS } from "../ujian/bantuSesi";
import { type BenihHadir, skemaBenihHadir } from "./benih";

export const SLUG = "sk-cempaka-biru";
export const ORG_ID = "org-benih";
export const SEKARANG = Date.UTC(2030, 0, 7, 6, 0, 0);

export const emel = (id: string) => `${id}@contoh.test`;

export const AHLI: [string, Peranan][] = [
  ["pentadbir-b", "pentadbir"],
  ["staf-b", "staf"],
  ["staf2-b", "staf"],
  ["p1", "pengguna"],
  ["p2", "pengguna"],
  ["p3", "pengguna"],
  ["p4", "pengguna"],
  ["p5", "pengguna"],
];
export const peranEmel = new Map<string, Peranan>(AHLI.map(([id, p]) => [emel(id), p]));

export const data: BenihHadir = skemaBenihHadir.parse({
  organisasi: SLUG,
  pengguna: { pentadbir: emel("pentadbir-b"), staf: emel("staf-b") },
  sesi: [
    {
      tajuk: "Kelas Ujian Satu",
      jenis: JENIS,
      mulaMinitLalu: 3000,
      panjangMinit: 30,
      ditutup: true,
      jangkaan: { peranan: ["pengguna"] },
      hadir: [
        { emel: emel("p1"), minitSelepasMula: 0 },
        { emel: emel("p2"), minitSelepasMula: 3 },
        { emel: emel("p3"), minitSelepasMula: 25 },
      ],
    },
    {
      tajuk: "Kelas Ujian Dua",
      jenis: JENIS,
      mulaMinitLalu: 1500,
      panjangMinit: 30,
      oleh: "pentadbir",
      ditutup: true,
      jangkaan: { emel: [emel("p1"), emel("p2"), emel("p3")] },
      hadir: [
        { emel: emel("p1"), minitSelepasMula: 1 },
        { emel: emel("p4"), minitSelepasMula: 2 },
      ],
    },
    {
      tajuk: "Kelas Ujian Tiga",
      jenis: JENIS,
      mulaMinitLalu: 4,
      panjangMinit: 30,
      ditutup: false,
      jangkaan: { peranan: ["pengguna"] },
      hadir: [
        { emel: emel("p1"), minitSelepasMula: 1 },
        { emel: emel("p2"), minitSelepasMula: 3 },
      ],
    },
  ],
});

/** A deterministic random source that remembers every number it drew, so a test knows the codes. */
export function acakRekod(): { acak: Acak; dihasilkan: number[] } {
  let benih = 7;
  const dihasilkan: number[] = [];
  const acak: Acak = (maks) => {
    benih = (benih * 48271 + 11) % 2147483647;
    const nilai = benih % maks;
    dihasilkan.push(nilai);
    return nilai;
  };
  return { acak, dihasilkan };
}

/** A test database with the organisation and its members (not `tanpa`), or with nothing when `tanpaOrg`. */
export async function sediakan(pilihan: { tanpaOrg?: boolean; tanpa?: string } = {}): Promise<Db> {
  const db = await dbUjianHadir();
  if (pilihan.tanpaOrg === true) return db;
  await buatOrganisasi(db, ORG_ID, SLUG);
  for (const [id, peranan] of AHLI) {
    if (id !== pilihan.tanpa) await buatPenggunaDanAhli(db, ORG_ID, id, peranan);
  }
  return db;
}

export async function bilBaris(db: Db) {
  const [s, k, j] = await Promise.all([
    db.select().from(sesiHadir),
    db.select().from(kehadiran),
    db.select().from(jangkaan),
  ]);
  return { sesi: s.length, kehadiran: k.length, jangkaan: j.length };
}

/** Expected e-mails of a sesi, derived from the roles of the members. */
export function jangkaanEmel(s: BenihHadir["sesi"][number], peranan: Map<string, Peranan>): Set<string> {
  if ("emel" in s.jangkaan) return new Set(s.jangkaan.emel);
  const dipilih = s.jangkaan.peranan;
  return new Set([...peranan].filter(([, p]) => dipilih.includes(p)).map(([e]) => e));
}
