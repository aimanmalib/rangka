// Tempahan service, write side (R6, R7, R9). The only place that writes bookings.
//
// Atomicity: `buatTempahan` runs one write transaction (libsql `write` = BEGIN IMMEDIATE, so the database write lock is
// taken before any statement). The overlap test and the insert are ONE statement, `INSERT … SELECT … WHERE NOT EXISTS`,
// so a competing writer waits and then sees the committed row: there is no gap between check and write. The audit row
// is in the same transaction. The overlap triggers of migration 0001 are a second layer; their error maps to the same result.
// Inside a transaction only `tx` is used: an in-memory libsql client has one connection and the transaction holds it.

import { adalahRalatSibuk, type Gagal, gagal } from "@rangka/teras";
import { bacaTetapan, catatAudit, type Db, RalatAkses } from "@rangka/teras/pelayan";
import { and, asc, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { type StatusTempahan, sumber, tempahan } from "../db/skema";
import { statusMenyekat } from "../domain/bertindih";
import { semakHad } from "../domain/had";
import { bolehUbahStatus } from "../domain/izin";
import { peralihanSah, perluSemakBertindih } from "../domain/status";
import { julatTanpaUbahJam, tarikhSah, tempatanKeUtc } from "../domain/waktu";
import { pastikanIzin, perananDiperlukan } from "./akses";
import { adalahRalatBertindih } from "./hasil";
import { bacaTetapanTempah } from "./tetapan";

export type { BarisHari, BarisSaya } from "./tempahanBaca";
export { senaraiTempahanHari, senaraiTempahanSaya } from "./tempahanBaca";
export type { BarisKelulusan } from "./tempahanKelulusan";
export { bilMenunggu, senaraiKelulusan } from "./tempahanKelulusan";

export type RekodTempahan = typeof tempahan.$inferSelect;
export type HasilBuat = { ok: true; tempahan: RekodTempahan } | Gagal;
export type HasilUbah = { ok: true; daripada: StatusTempahan; kepada: StatusTempahan } | Gagal;

/** `'menunggu', 'diluluskan'` as bound parameters, for raw SQL. */
const menyekatSql = sql.join(
  statusMenyekat.map((s) => sql`${s}`),
  sql`, `,
);

/** Free text from a form: trimmed, and an empty string is stored as no value. */
function teksAtauNull(nilai: string | null | undefined): string | null {
  if (typeof nilai !== "string") return null;
  const t = nilai.trim();
  return t === "" ? null : t;
}

/** The first blocking tempahan of the sumber that overlaps `[mula, tamat)`, as `{ mula, tamat }` only (no booker). */
async function cariBertindih(
  db: Pick<Db, "select">,
  p: { organisasiId: string; sumberId: string; mula: number; tamat: number; kecuali?: string },
): Promise<{ mula: number; tamat: number } | undefined> {
  const baris = await db
    .select({ mula: tempahan.mula, tamat: tempahan.tamat })
    .from(tempahan)
    .where(
      and(
        eq(tempahan.organisasi_id, p.organisasiId),
        eq(tempahan.sumber_id, p.sumberId),
        inArray(tempahan.status, [...statusMenyekat]),
        lt(tempahan.mula, p.tamat),
        gt(tempahan.tamat, p.mula),
        p.kecuali === undefined ? undefined : ne(tempahan.id, p.kecuali),
      ),
    )
    .orderBy(asc(tempahan.mula))
    .limit(1);
  return baris[0];
}

export interface ParamBuat {
  organisasiId: string;
  aktorId: string;
  sumberId: string;
  /** Local date, YYYY-MM-DD, in the organisation's zone. */
  tarikh: string;
  /** Start and end as minutes since local midnight (the slot boundaries the user picked). */
  mulaSlot: number;
  tamatSlot: number;
  tajuk?: string | null;
  catatan?: string | null;
  /** The current instant. Passed in so tests and the seed control time; never read from the clock here. */
  sekarang: Date;
}

/**
 * Create a tempahan. Pentadbir or staf only (`RalatAkses` otherwise). Returns `{ ok: false, ralat }` for every other
 * refusal and writes nothing then. Starts as `menunggu` when approval is required, otherwise `diluluskan`.
 */
export async function buatTempahan(db: Db, p: ParamBuat): Promise<HasilBuat> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "buatTempahan");

  const tetapanOrg = await bacaTetapan(db, p.organisasiId);
  const tetapan = await bacaTetapanTempah(db, p.organisasiId);
  const sasaran = await db
    .select({ id: sumber.id })
    .from(sumber)
    .where(and(eq(sumber.id, p.sumberId), eq(sumber.organisasi_id, p.organisasiId), eq(sumber.aktif, true)))
    .limit(1);
  if (sasaran.length === 0) return gagal("ralat.tempah.tidakDijumpai");

  if (!tarikhSah(p.tarikh)) return gagal("ralat.tempah.tarikhTidakSah");
  if (!Number.isInteger(p.mulaSlot) || !Number.isInteger(p.tamatSlot)) return gagal("ralat.tempah.masaTidakSah");
  const mula = tempatanKeUtc(p.tarikh, p.mulaSlot, tetapanOrg.zonMasa);
  const tamat = tempatanKeUtc(p.tarikh, p.tamatSlot, tetapanOrg.zonMasa);
  if (mula === null || tamat === null) return gagal("ralat.tempah.masaTidakSah");
  if (!julatTanpaUbahJam(mula, tamat, p.mulaSlot, p.tamatSlot)) return gagal("ralat.tempah.masaTidakSah");

  const langgar = semakHad({
    tarikh: p.tarikh,
    zon: tetapanOrg.zonMasa,
    waktuOperasi: tetapanOrg.waktuOperasi,
    tetapan,
    mula,
    tamat,
    mulaMinit: p.mulaSlot,
    tamatMinit: p.tamatSlot,
    sekarang: p.sekarang,
  });
  if (langgar !== null) return gagal(langgar.kunci, langgar.param);

  const now = p.sekarang.getTime();
  const rekod: RekodTempahan = {
    id: crypto.randomUUID(),
    organisasi_id: p.organisasiId,
    sumber_id: p.sumberId,
    pengguna_id: p.aktorId,
    mula,
    tamat,
    tajuk: teksAtauNull(p.tajuk),
    catatan: teksAtauNull(p.catatan),
    status: tetapan.perluKelulusan ? "menunggu" : "diluluskan",
    sebab_tolak: null,
    diputuskan_oleh: null,
    dicipta_pada: now,
    dikemas_kini_pada: now,
  };

  try {
    const ditulis = await db.transaction(async (tx) => {
      const hasil = await tx.run(sql`
        INSERT INTO tempahan (id, organisasi_id, sumber_id, pengguna_id, mula, tamat, tajuk, catatan, status,
                              sebab_tolak, diputuskan_oleh, dicipta_pada, dikemas_kini_pada)
        SELECT ${rekod.id}, ${rekod.organisasi_id}, ${rekod.sumber_id}, ${rekod.pengguna_id}, ${mula}, ${tamat},
               ${rekod.tajuk}, ${rekod.catatan}, ${rekod.status}, NULL, NULL, ${now}, ${now}
        WHERE NOT EXISTS (
          SELECT 1 FROM tempahan
          WHERE organisasi_id = ${p.organisasiId} AND sumber_id = ${p.sumberId}
            AND status IN (${menyekatSql}) AND mula < ${tamat} AND ${mula} < tamat
        )`);
      if (hasil.rowsAffected !== 1) return false;
      await catatAudit(tx, {
        organisasiId: p.organisasiId,
        aktorId: p.aktorId,
        tindakan: "tempahan.cipta",
        sasaran: `tempahan:${rekod.id}`,
        butiran: { sumberId: p.sumberId, mula, tamat, status: rekod.status, tajuk: rekod.tajuk },
      });
      return true;
    });
    if (ditulis) return { ok: true, tempahan: rekod };
  } catch (ralat) {
    if (adalahRalatSibuk(ralat)) return gagal("ralat.tempah.sibuk");
    if (!adalahRalatBertindih(ralat)) throw ralat;
  }
  // Nothing was written: report the slot that is in the way.
  const lawan = await cariBertindih(db, { organisasiId: p.organisasiId, sumberId: p.sumberId, mula, tamat });
  return gagal("ralat.tempah.bertindih", lawan ?? { mula, tamat });
}

export interface ParamUbah {
  organisasiId: string;
  aktorId: string;
  id: string;
  ke: StatusTempahan;
  /** Reason, kept only when rejecting. */
  sebab?: string | null;
  sekarang: Date;
}

const tindakanStatus: Readonly<Record<StatusTempahan, string>> = {
  menunggu: "tempahan.menunggu",
  diluluskan: "tempahan.lulus",
  ditolak: "tempahan.tolak",
  dibatalkan: "tempahan.batal",
};

/** Error key for a tempahan that has already started: a cancel gets its own message. */
function kunciSudahMula(ke: StatusTempahan): string {
  return ke === "dibatalkan" ? "ralat.tempah.batalSudahMula" : "ralat.tempah.status.tidakSah";
}

async function bacaSatu(db: Pick<Db, "select">, organisasiId: string, id: string): Promise<RekodTempahan | undefined> {
  const baris = await db
    .select()
    .from(tempahan)
    .where(and(eq(tempahan.id, id), eq(tempahan.organisasi_id, organisasiId)))
    .limit(1);
  return baris[0];
}

/**
 * Move a tempahan along a legal edge (`menunggu` → any other, `diluluskan` → `dibatalkan`). The UPDATE is conditional on
 * the status read and on the start being in the future, so a concurrent change gives `status.sudahBerubah` and nothing
 * is written. Audit entry (old and new status) in the same transaction.
 * Access (R10, `domain/izin.ts`): pentadbir may do every edge; staf may only cancel their own tempahan; pengguna and
 * non-members nothing. Anything else is `RalatAkses`.
 */
export async function ubahStatus(db: Db, p: ParamUbah): Promise<HasilUbah> {
  // Before reading the row: a role that could never do this change learns nothing about the id (no `tidakDijumpai`).
  const peranan = await perananDiperlukan(db, p.organisasiId, p.aktorId);
  if (!bolehUbahStatus(peranan, p.ke, { pemilik: true })) throw new RalatAkses();

  const lama = await bacaSatu(db, p.organisasiId, p.id);
  if (lama === undefined) return gagal("ralat.tempah.tidakDijumpai");
  if (!bolehUbahStatus(peranan, p.ke, { pemilik: lama.pengguna_id === p.aktorId })) throw new RalatAkses();

  const now = p.sekarang.getTime();
  if (!peralihanSah(lama.status, p.ke)) return gagal("ralat.tempah.status.tidakSah");
  if (lama.mula <= now) return gagal(kunciSudahMula(p.ke));

  const semak = perluSemakBertindih(lama.status, p.ke);
  const sebab = p.ke === "ditolak" ? teksAtauNull(p.sebab) : null;
  try {
    const diubah = await db.transaction(async (tx) => {
      const hasil = await tx
        .update(tempahan)
        .set({
          status: p.ke,
          diputuskan_oleh: p.aktorId,
          dikemas_kini_pada: now,
          ...(p.ke === "ditolak" ? { sebab_tolak: sebab } : {}),
        })
        .where(
          and(
            eq(tempahan.id, p.id),
            eq(tempahan.organisasi_id, p.organisasiId),
            eq(tempahan.status, lama.status),
            gt(tempahan.mula, now),
            semak
              ? sql`NOT EXISTS (
                  SELECT 1 FROM tempahan AS o
                  WHERE o.organisasi_id = ${p.organisasiId} AND o.sumber_id = ${lama.sumber_id} AND o.id <> ${p.id}
                    AND o.status IN (${menyekatSql}) AND o.mula < ${lama.tamat} AND ${lama.mula} < o.tamat
                )`
              : undefined,
          ),
        );
      if (hasil.rowsAffected !== 1) return false;
      await catatAudit(tx, {
        organisasiId: p.organisasiId,
        aktorId: p.aktorId,
        tindakan: tindakanStatus[p.ke],
        sasaran: `tempahan:${p.id}`,
        butiran: { daripada: lama.status, kepada: p.ke, ...(sebab === null ? {} : { sebab }) },
      });
      return true;
    });
    if (diubah) return { ok: true, daripada: lama.status, kepada: p.ke };
  } catch (ralat) {
    if (adalahRalatSibuk(ralat)) return gagal("ralat.tempah.sibuk");
    if (!adalahRalatBertindih(ralat)) throw ralat;
  }

  // Nothing was written. Re-read to say why.
  const semula = await bacaSatu(db, p.organisasiId, p.id);
  if (semula === undefined) return gagal("ralat.tempah.tidakDijumpai");
  if (semula.status !== lama.status) return gagal("ralat.tempah.status.sudahBerubah");
  if (semula.mula <= now) return gagal(kunciSudahMula(p.ke));
  const lawan = await cariBertindih(db, {
    organisasiId: p.organisasiId,
    sumberId: semula.sumber_id,
    mula: semula.mula,
    tamat: semula.tamat,
    kecuali: semula.id,
  });
  return gagal("ralat.tempah.bertindih", lawan ?? { mula: semula.mula, tamat: semula.tamat });
}
