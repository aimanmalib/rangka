// Fictional demo data for Hadir (R1, R2, R5). Runs after the teras seed: the organisation and its members must exist.
// Everything goes through the services (`bukaSesi`, `pastikanKod`, `daftarMasuk`, `tutupSesi`), so the rules and the audit
// log apply to the seed like to any user. Times are minutes before `sekarang`, never fixed calendar dates.
// Idempotent: a sesi is found by (organisation, title); an existing sesi is left untouched.
// The seed never prints, returns, or puts a kod into an error: it types the stored kod of a window into `daftarMasuk`
// and keeps it in a local variable only. Audit entries are stamped by teras with real time (design note 10).

import type { Peranan } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { sesiHadir } from "../db/skema";
import type { Acak } from "../domain/kod";
import { indeksTetingkap } from "../domain/tetingkap";
import { tetapanBorang } from "../konfig";
import { daftarMasuk } from "../servis/daftarMasuk";
import { acakSelamat, pastikanKod } from "../servis/kod";
import { bukaSesi, tutupSesi } from "../servis/sesi";

const MS_SEMINIT = 60_000;
const kunciSah = /^[a-z0-9-]+$/;

const skemaPeranan = z.enum(["pentadbir", "staf", "pengguna"]);

const skemaHadirBenih = z.object({
  emel: z.string().email(),
  /** Minutes after the sesi was opened. */
  minitSelepasMula: z.number().int().min(0),
});

const skemaSesiBenih = z.object({
  tajuk: z.string().trim().min(1),
  /** A `kunci` of the Hadir settings `jenisSesi`; `bukaSesi` checks it. */
  jenis: z.string().regex(kunciSah),
  /** Minutes before `sekarang` that the sesi was opened. */
  mulaMinitLalu: z.number().int().min(0),
  /** Planned length. Required for the open sesi, so the schema can check it has not passed. */
  panjangMinit: z.number().int().min(1).optional(),
  /** Who opens it; default the staf. */
  oleh: z.enum(["pentadbir", "staf"]).optional(),
  ditutup: z.boolean(),
  jangkaan: z.union([
    z.object({ peranan: z.array(skemaPeranan).min(1) }).strict(),
    z.object({ emel: z.array(z.string().email()).min(1) }).strict(),
  ]),
  hadir: z.array(skemaHadirBenih),
});

export const skemaBenihHadir = z
  .object({
    organisasi: z.string().regex(kunciSah),
    pengguna: z.object({ pentadbir: z.string().email(), staf: z.string().email() }),
    sesi: z.array(skemaSesiBenih).min(1),
  })
  .superRefine((data, ctx) => {
    const masalah = (message: string, i: number) => ctx.addIssue({ code: "custom", message, path: ["sesi", i] });
    const tajuk = new Set<string>();
    let terbuka = 0;
    let tambahan = 0;
    for (const [i, s] of data.sesi.entries()) {
      if (tajuk.has(s.tajuk)) masalah(`tajuk berulang: ${s.tajuk}`, i);
      tajuk.add(s.tajuk);
      if (!s.ditutup) {
        terbuka += 1;
        if (s.panjangMinit === undefined) masalah(`sesi terbuka mesti ada panjangMinit: ${s.tajuk}`, i);
        else if (s.mulaMinitLalu >= s.panjangMinit) masalah(`sesi terbuka sudah melepasi panjangnya: ${s.tajuk}`, i);
      }
      const emel = new Set<string>();
      for (const h of s.hadir) {
        if (emel.has(h.emel)) masalah(`${h.emel} hadir dua kali dalam: ${s.tajuk}`, i);
        emel.add(h.emel);
        if (h.minitSelepasMula > s.mulaMinitLalu) masalah(`hadir pada masa depan: ${s.tajuk}`, i);
        if (s.panjangMinit !== undefined && h.minitSelepasMula >= s.panjangMinit) {
          masalah(`hadir di luar panjang sesi: ${s.tajuk}`, i);
        }
      }
      if ("emel" in s.jangkaan) {
        const senarai = new Set(s.jangkaan.emel);
        if (senarai.size !== s.jangkaan.emel.length) masalah(`senarai jangkaan berulang: ${s.tajuk}`, i);
        // Only a chosen list can be checked here; who a role list holds is known only from the database.
        tambahan += s.hadir.filter((h) => !senarai.has(h.emel)).length;
      }
    }
    if (terbuka !== 1) {
      ctx.addIssue({ code: "custom", message: `tepat satu sesi mesti kekal dibuka (ada ${terbuka})`, path: ["sesi"] });
    }
    if (tambahan > 1) {
      ctx.addIssue({
        code: "custom",
        message: "paling banyak satu hadir tambahan dalam senarai pilihan",
        path: ["sesi"],
      });
    }
  });

export type BenihHadir = z.infer<typeof skemaBenihHadir>;

export interface HasilSemaiHadir {
  sesi: number;
  kehadiran: number;
}

interface AhliOrg {
  id: string;
  peranan: Peranan;
}

/** Every member of the organisation by e-mail. */
async function muatAhli(db: Db, organisasiId: string): Promise<Map<string, AhliOrg>> {
  const baris = await db
    .select({ emel: skema.pengguna.email, id: skema.pengguna.id, peranan: skema.ahli.peranan })
    .from(skema.ahli)
    .innerJoin(skema.pengguna, eq(skema.pengguna.id, skema.ahli.pengguna_id))
    .where(eq(skema.ahli.organisasi_id, organisasiId));
  return new Map(baris.map((b) => [b.emel, { id: b.id, peranan: b.peranan as Peranan }]));
}

function emelDalamFail(data: BenihHadir): string[] {
  const semua = new Set([data.pengguna.pentadbir, data.pengguna.staf]);
  for (const s of data.sesi) {
    if ("emel" in s.jangkaan) for (const e of s.jangkaan.emel) semua.add(e);
    for (const h of s.hadir) semua.add(h.emel);
  }
  return [...semua];
}

/**
 * Seed the sesi and check-ins of `data`. `sekarang` is the injected current instant (epoch ms); `acak` the random source
 * for the codes (tests pass a fixed one). Returns how many rows were created; a second run creates none. Throws an `Error`
 * with a clear message when the organisation or a member is missing (run the teras seed first) or a service refuses a
 * row. The message names the sesi title and the e-mail, never a kod.
 */
export async function semaiHadir(
  db: Db,
  data: BenihHadir,
  sekarang: number,
  acak: Acak = acakSelamat,
): Promise<HasilSemaiHadir> {
  const benih = skemaBenihHadir.parse(data);

  const [org] = await db
    .select({ id: skema.organisasi.id })
    .from(skema.organisasi)
    .where(eq(skema.organisasi.slug, benih.organisasi))
    .limit(1);
  if (org === undefined) {
    throw new Error(`Benih Hadir: organisation ${benih.organisasi} not found — run the teras seed first (pnpm seed).`);
  }
  const organisasiId = org.id;

  const ahli = await muatAhli(db, organisasiId);
  const tiada = emelDalamFail(benih).filter((e) => !ahli.has(e));
  if (tiada.length > 0) {
    throw new Error(
      `Benih Hadir: members missing from ${benih.organisasi}: ${tiada.join(", ")} — run the teras seed first (pnpm seed).`,
    );
  }
  const id = (emel: string): string => {
    const a = ahli.get(emel);
    if (a === undefined) throw new Error(`Benih Hadir: ${emel} tiada dalam organisasi.`);
    return a.id;
  };
  const pembuka = { pentadbir: id(benih.pengguna.pentadbir), staf: id(benih.pengguna.staf) };

  let sesiBaharu = 0;
  let kehadiranBaharu = 0;
  for (const s of benih.sesi) {
    const [ada] = await db
      .select({ id: sesiHadir.id })
      .from(sesiHadir)
      .where(and(eq(sesiHadir.organisasi_id, organisasiId), eq(sesiHadir.tajuk, s.tajuk)))
      .limit(1);
    if (ada !== undefined) continue;

    const aktorId = pembuka[s.oleh ?? "staf"];
    const mula = sekarang - s.mulaMinitLalu * MS_SEMINIT;
    const buka = await bukaSesi(db, {
      organisasiId,
      aktorId,
      tajuk: s.tajuk,
      jenis: s.jenis,
      ...(s.panjangMinit === undefined ? {} : { panjangMinit: s.panjangMinit }),
      jangkaan: "emel" in s.jangkaan ? { pengguna: s.jangkaan.emel.map(id) } : { peranan: s.jangkaan.peranan },
      sekarang: mula,
      panjangTajukMaks: tetapanBorang.panjangTajukMaks,
    });
    if (!buka.ok) throw new Error(`Benih Hadir: sesi "${s.tajuk}" ditolak (${buka.ralat}).`);
    const sesi = buka.sesi;
    sesiBaharu += 1;

    const tamatRancangan = mula + sesi.panjang_minit * MS_SEMINIT;
    if (!s.ditutup && sekarang >= tamatRancangan) {
      throw new Error(`Benih Hadir: sesi "${s.tajuk}" sudah melepasi panjangnya tetapi tidak ditutup.`);
    }

    // Check-ins in time order, each with the kod of the window it falls in.
    const urutan = [...s.hadir].sort((a, b) => a.minitSelepasMula - b.minitSelepasMula);
    let terakhir = mula;
    for (const h of urutan) {
      const pada = mula + h.minitSelepasMula * MS_SEMINIT;
      if (pada >= tamatRancangan || pada > sekarang) {
        throw new Error(`Benih Hadir: hadir ${h.emel} dalam "${s.tajuk}" di luar panjang sesi.`);
      }
      const n = indeksTetingkap(sesi.mula, sesi.saat_putaran, pada);
      if (n === null) throw new Error(`Benih Hadir: sesi "${s.tajuk}" belum bermula pada masa hadir ${h.emel}.`);
      const kod = await db.transaction((tx) => pastikanKod(tx, sesi, n, acak, pada));
      const hasil = await daftarMasuk(db, {
        organisasiId,
        aktorId: id(h.emel),
        sesiId: sesi.id,
        kod,
        sekarang: pada,
        acak,
      });
      if (!hasil.ok) throw new Error(`Benih Hadir: hadir ${h.emel} dalam "${s.tajuk}" ditolak (${hasil.ralat}).`);
      if (hasil.sudahHadir) throw new Error(`Benih Hadir: ${h.emel} sudah hadir dalam "${s.tajuk}".`);
      kehadiranBaharu += 1;
      terakhir = pada;
    }

    if (s.ditutup) {
      const tutupPada = Math.min(terakhir + MS_SEMINIT, tamatRancangan - 1, sekarang);
      const tutup = await tutupSesi(db, { organisasiId, aktorId, sesiId: sesi.id, sekarang: tutupPada });
      if (!tutup.ok) throw new Error(`Benih Hadir: sesi "${s.tajuk}" tidak dapat ditutup (${tutup.ralat}).`);
    }
  }

  return { sesi: sesiBaharu, kehadiran: kehadiranBaharu };
}
