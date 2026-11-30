// Fictional demo data for Tempah (R1, R2). Runs after the teras seed: the organisation and its users must exist.
// Everything goes through the services (`ciptaSumber`, `buatTempahan`, `ubahStatus`), so the rules, the overlap check
// and the audit log apply to the seed like to any user. Dates are relative to `sekarang`, never fixed calendar dates.
// Idempotent: a sumber is found by its Malay name, a tempahan by (sumber, title).

import { hariMingguTarikh, minitDariJam, tambahHari, tarikhDiZon, tempatanKeUtc } from "@rangka/teras";
import { bacaTetapan, type Db, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { semuaStatus, tempahan } from "../db/skema";
import { hariBuka } from "../domain/hariBuka";
import { ciptaSumber, senaraiSumber } from "../servis/sumber";
import { buatTempahan, ubahStatus } from "../servis/tempahan";

const kunciSah = /^[a-z0-9-]+$/;
const jamSah = /^([01]\d|2[0-3]):[0-5]\d$/;

const skemaSumberBenih = z.object({
  /** Reference used inside this file only; not stored. */
  kunci: z.string().regex(kunciSah),
  namaMs: z.string().min(1),
  namaEn: z.string().min(1),
  /** A `kunci` from the Tempah settings of the organisation. Checked by `ciptaSumber`. */
  jenis: z.string().regex(kunciSah),
  kapasiti: z.number().int().positive().nullable().optional(),
});

const skemaTempahanBenih = z.object({
  sumber: z.string().regex(kunciSah),
  /**
   * 0 = day 0, the date of the seed instant if it is open (and the booking has not started yet), else the next open
   * date; n >= 1 = the n-th open day after today (1 = the next open day), by the organisation's opening hours.
   */
  hari: z.number().int().min(0),
  mula: z.string().regex(jamSah),
  tamat: z.string().regex(jamSah),
  tajuk: z.string().min(1),
  oleh: z.enum(["pentadbir", "staf"]),
  status: z.enum(semuaStatus),
  /** Reason shown to the booker when the status is `ditolak`. */
  sebab: z.string().min(1).optional(),
});

export const skemaBenihTempah = z
  .object({
    organisasi: z.string().regex(kunciSah),
    pengguna: z.object({ pentadbir: z.string().email(), staf: z.string().email() }),
    sumber: z.array(skemaSumberBenih).min(1),
    tempahan: z.array(skemaTempahanBenih),
  })
  .superRefine((data, ctx) => {
    const kunci = new Set<string>();
    for (const [i, s] of data.sumber.entries()) {
      if (kunci.has(s.kunci))
        ctx.addIssue({ code: "custom", message: `sumber.kunci berulang: ${s.kunci}`, path: ["sumber", i] });
      kunci.add(s.kunci);
    }
    const tajuk = new Set<string>();
    for (const [i, t] of data.tempahan.entries()) {
      if (!kunci.has(t.sumber))
        ctx.addIssue({ code: "custom", message: `sumber tidak dikenali: ${t.sumber}`, path: ["tempahan", i] });
      if (minitDariJam(t.mula) >= minitDariJam(t.tamat)) {
        ctx.addIssue({ code: "custom", message: `mula mesti sebelum tamat: ${t.tajuk}`, path: ["tempahan", i] });
      }
      const kunciTajuk = `${t.sumber}|${t.tajuk}`;
      if (tajuk.has(kunciTajuk))
        ctx.addIssue({ code: "custom", message: `tajuk berulang: ${t.tajuk}`, path: ["tempahan", i] });
      tajuk.add(kunciTajuk);
    }
  });

export type BenihTempah = z.infer<typeof skemaBenihTempah>;

export interface HasilSemaiTempah {
  sumber: number;
  tempahan: number;
}

/**
 * Local date of the `n`-th open day after the local day of `sekarang` (n >= 1: 1 = the next open day).
 *
 * `n = 0` is "day 0": the local date of `sekarang` when that date is open, otherwise the next open date. If
 * `mulaAwalMinit` (the earliest start, in minutes since local midnight, of the rows placed on day 0) is given and that
 * start has already passed at `sekarang`, today is skipped too and day 0 is the next open date: a booking cannot start in
 * the past. Day 0 may therefore equal day 1 (a closed or already-started seed day); the seed rows on the two days use
 * other resources and times, so they never overlap.
 */
export function hariBukaKe(
  n: number,
  sekarang: Date,
  zon: string,
  waktuOperasi: Awaited<ReturnType<typeof bacaTetapan>>["waktuOperasi"],
  mulaAwalMinit?: number,
): string {
  if (n === 0) {
    const hariIni = tarikhDiZon(sekarang, zon);
    if (hariBuka(hariIni, waktuOperasi)) {
      const mula = mulaAwalMinit === undefined ? null : tempatanKeUtc(hariIni, mulaAwalMinit, zon);
      if (mula === null || mula > sekarang.getTime()) return hariIni;
    }
    return hariBukaKe(1, sekarang, zon, waktuOperasi);
  }
  let tarikh = tarikhDiZon(sekarang, zon);
  let bil = 0;
  for (let langkah = 0; langkah < 366; langkah++) {
    tarikh = tambahHari(tarikh, 1);
    if (waktuOperasi[hariMingguTarikh(tarikh)] === null) continue;
    bil += 1;
    if (bil === n) return tarikh;
  }
  throw new Error("Benih Tempah: waktu operasi organisasi tiada hari buka.");
}

/** The id of the user with this e-mail who is a member of the organisation with `peranan`. */
async function cariAhli(db: Db, organisasiId: string, emel: string, peranan: string): Promise<string> {
  const baris = await db
    .select({ id: skema.pengguna.id })
    .from(skema.pengguna)
    .innerJoin(
      skema.ahli,
      and(
        eq(skema.ahli.pengguna_id, skema.pengguna.id),
        eq(skema.ahli.organisasi_id, organisasiId),
        eq(skema.ahli.peranan, peranan as "pentadbir" | "staf" | "pengguna"),
      ),
    )
    .where(eq(skema.pengguna.email, emel))
    .limit(1);
  const id = baris[0]?.id;
  if (id === undefined) {
    throw new Error(
      `Benih Tempah: pengguna ${emel} (${peranan}) tiada dalam organisasi. Jalankan benih teras dahulu (pnpm seed).`,
    );
  }
  return id;
}

/**
 * Seed the sumber and tempahan of `data`. `sekarang` is the injected current instant. Returns how many rows were
 * created; a second run with the same data creates none. Throws an `Error` with a clear message when the organisation
 * or its users are missing (run the teras seed first) or when a service refuses a row.
 */
export async function semaiTempah(db: Db, data: BenihTempah, sekarang: Date): Promise<HasilSemaiTempah> {
  const benih = skemaBenihTempah.parse(data);

  const org = (
    await db
      .select({ id: skema.organisasi.id })
      .from(skema.organisasi)
      .where(eq(skema.organisasi.slug, benih.organisasi))
      .limit(1)
  )[0];
  if (org === undefined) {
    throw new Error(
      `Benih Tempah: organisasi "${benih.organisasi}" tidak dijumpai. Jalankan benih teras dahulu (pnpm seed).`,
    );
  }
  const organisasiId = org.id;
  const aktor = {
    pentadbir: await cariAhli(db, organisasiId, benih.pengguna.pentadbir, "pentadbir"),
    staf: await cariAhli(db, organisasiId, benih.pengguna.staf, "staf"),
  };
  const { zonMasa, waktuOperasi } = await bacaTetapan(db, organisasiId);

  // Sumber: found by Malay name (active or not), otherwise created.
  const sedia = await senaraiSumber(db, { organisasiId, termasukTidakAktif: true });
  const idSumber = new Map<string, string>();
  let sumberBaharu = 0;
  for (const s of benih.sumber) {
    const ada = sedia.find((r) => r.nama_ms === s.namaMs);
    if (ada !== undefined) {
      idSumber.set(s.kunci, ada.id);
      continue;
    }
    const hasil = await ciptaSumber(db, {
      organisasiId,
      aktorId: aktor.pentadbir,
      namaMs: s.namaMs,
      namaEn: s.namaEn,
      jenis: s.jenis,
      kapasiti: s.kapasiti ?? null,
      sekarang,
    });
    if (!hasil.ok) throw new Error(`Benih Tempah: sumber "${s.namaMs}" ditolak (${hasil.ralat}).`);
    idSumber.set(s.kunci, hasil.sumber.id);
    sumberBaharu += 1;
  }

  // Tempahan: created in file order, each one taken to its final status before the next, so a rejected or
  // cancelled booking has already freed its slot when a later one uses it.
  let tempahanBaharu = 0;
  // Day 0 is one date for all its rows: the earliest start decides whether today is already too late.
  const hariNol = benih.tempahan.filter((t) => t.hari === 0).map((t) => minitDariJam(t.mula));
  const mulaAwalNol = hariNol.length === 0 ? undefined : Math.min(...hariNol);
  for (const t of benih.tempahan) {
    const sumberId = idSumber.get(t.sumber);
    if (sumberId === undefined) throw new Error(`Benih Tempah: sumber "${t.sumber}" tidak dikenali.`);
    const ada = await db
      .select({ id: tempahan.id })
      .from(tempahan)
      .where(
        and(eq(tempahan.organisasi_id, organisasiId), eq(tempahan.sumber_id, sumberId), eq(tempahan.tajuk, t.tajuk)),
      )
      .limit(1);
    if (ada.length > 0) continue;

    const hasil = await buatTempahan(db, {
      organisasiId,
      aktorId: aktor[t.oleh],
      sumberId,
      tarikh: hariBukaKe(t.hari, sekarang, zonMasa, waktuOperasi, mulaAwalNol),
      mulaSlot: minitDariJam(t.mula),
      tamatSlot: minitDariJam(t.tamat),
      tajuk: t.tajuk,
      sekarang,
    });
    if (!hasil.ok) throw new Error(`Benih Tempah: tempahan "${t.tajuk}" ditolak (${hasil.ralat}).`);
    tempahanBaharu += 1;

    if (hasil.tempahan.status !== t.status) {
      const ubah = await ubahStatus(db, {
        organisasiId,
        aktorId: aktor.pentadbir,
        id: hasil.tempahan.id,
        ke: t.status,
        sebab: t.sebab ?? null,
        sekarang,
      });
      if (!ubah.ok) {
        throw new Error(
          `Benih Tempah: tempahan "${t.tajuk}" tidak boleh jadi ${t.status} (${ubah.ralat}). Semak tetapan kelulusan Tempah.`,
        );
      }
    }
  }

  return { sumber: sumberBaharu, tempahan: tempahanBaharu };
}
