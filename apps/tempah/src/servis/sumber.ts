// Sumber service (R2): the list of things that can be booked. Every function takes `organisasiId` and puts it in
// every WHERE clause, so a sumber id from another organisation behaves as not found. Sumber are deactivated, never deleted.

import { type Gagal, gagal } from "@rangka/teras";
import { catatAudit, type Db } from "@rangka/teras/pelayan";
import { and, asc, eq } from "drizzle-orm";
import { sumber } from "../db/skema";
import { pastikanIzin } from "./akses";
import { bacaTetapanTempah } from "./tetapan";

export type RekodSumber = typeof sumber.$inferSelect;
export type HasilSumber = { ok: true; sumber: RekodSumber } | Gagal;

/** Longest sumber name. A structural limit of the column use, like the teras organisation name. */
const panjangNamaMaks = 80;

/** Sumber of an organisation, by Malay name. Active ones only unless `termasukTidakAktif`; optionally one type.
 * With `aktorId` the actor must be a member (`RalatAkses` otherwise); without it the caller (seed, tests) has checked. */
export async function senaraiSumber(
  db: Pick<Db, "select">,
  params: { organisasiId: string; aktorId?: string; jenis?: string; termasukTidakAktif?: boolean },
): Promise<RekodSumber[]> {
  if (params.aktorId !== undefined) await pastikanIzin(db, params.organisasiId, params.aktorId, "lihatGrid");
  const syarat = [eq(sumber.organisasi_id, params.organisasiId)];
  if (params.termasukTidakAktif !== true) syarat.push(eq(sumber.aktif, true));
  if (params.jenis !== undefined) syarat.push(eq(sumber.jenis, params.jenis));
  return db
    .select()
    .from(sumber)
    .where(and(...syarat))
    .orderBy(asc(sumber.nama_ms), asc(sumber.id));
}

/** The trimmed name, or `null` when it is not a string of 1 to 80 characters. */
function semakNama(nilai: unknown): string | null {
  if (typeof nilai !== "string") return null;
  const nama = nilai.trim();
  return nama.length >= 1 && nama.length <= panjangNamaMaks ? nama : null;
}

function kapasitiSah(nilai: unknown): nilai is number | null {
  return nilai === null || (typeof nilai === "number" && Number.isSafeInteger(nilai) && nilai > 0);
}

function jenisAda(tetapan: { jenisSumber: readonly { kunci: string }[] }, jenis: unknown): boolean {
  return typeof jenis === "string" && tetapan.jenisSumber.some((j) => j.kunci === jenis);
}

/** Create a sumber. Pentadbir only (`RalatAkses` otherwise). The type must be listed in the organisation's Tempah settings. */
export async function ciptaSumber(
  db: Db,
  params: {
    organisasiId: string;
    aktorId: string;
    namaMs: string;
    namaEn: string;
    jenis: string;
    kapasiti?: number | null;
    sekarang?: Date;
  },
): Promise<HasilSumber> {
  await pastikanIzin(db, params.organisasiId, params.aktorId, "urusTetapan");

  const namaMs = semakNama(params.namaMs);
  const namaEn = semakNama(params.namaEn);
  if (namaMs === null || namaEn === null) return gagal("ralat.tempah.sumber.nama");

  const tetapan = await bacaTetapanTempah(db, params.organisasiId);
  if (!jenisAda(tetapan, params.jenis)) return gagal("ralat.tempah.sumber.jenis");

  const kapasiti = params.kapasiti ?? null;
  if (!kapasitiSah(kapasiti)) return gagal("ralat.tempah.sumber.kapasiti");

  const sekarang = (params.sekarang ?? new Date()).getTime();
  const rekod: RekodSumber = {
    id: crypto.randomUUID(),
    organisasi_id: params.organisasiId,
    nama_ms: namaMs,
    nama_en: namaEn,
    jenis: params.jenis,
    kapasiti,
    aktif: true,
    dicipta_pada: sekarang,
    dikemas_kini_pada: sekarang,
  };

  await db.transaction(async (tx) => {
    await tx.insert(sumber).values(rekod);
    await catatAudit(tx, {
      organisasiId: params.organisasiId,
      aktorId: params.aktorId,
      tindakan: "sumber.cipta",
      sasaran: `sumber:${rekod.id}`,
      butiran: { namaMs, namaEn, jenis: rekod.jenis, kapasiti },
    });
  });
  return { ok: true, sumber: rekod };
}

/**
 * Change a sumber: rename in both languages, change type, capacity (`null` clears it) or the active flag.
 * Fields left `undefined` stay as they are. Pentadbir only. A type is checked against the settings only when it
 * changes, so a sumber whose type was later removed from the settings can still be renamed or deactivated.
 * Writes nothing and no audit entry when nothing changes. Deactivating or reactivating gets its own audit entry.
 */
export async function kemaskiniSumber(
  db: Db,
  params: {
    organisasiId: string;
    aktorId: string;
    id: string;
    namaMs?: string;
    namaEn?: string;
    jenis?: string;
    kapasiti?: number | null;
    aktif?: boolean;
    sekarang?: Date;
  },
): Promise<HasilSumber> {
  await pastikanIzin(db, params.organisasiId, params.aktorId, "urusTetapan");

  const baris = await db
    .select()
    .from(sumber)
    .where(and(eq(sumber.id, params.id), eq(sumber.organisasi_id, params.organisasiId)))
    .limit(1);
  const lama = baris[0];
  if (lama === undefined) return gagal("ralat.tempah.tidakDijumpai");

  const set: Partial<RekodSumber> = {};
  if (params.namaMs !== undefined) {
    const nama = semakNama(params.namaMs);
    if (nama === null) return gagal("ralat.tempah.sumber.nama");
    if (nama !== lama.nama_ms) set.nama_ms = nama;
  }
  if (params.namaEn !== undefined) {
    const nama = semakNama(params.namaEn);
    if (nama === null) return gagal("ralat.tempah.sumber.nama");
    if (nama !== lama.nama_en) set.nama_en = nama;
  }
  if (params.jenis !== undefined && params.jenis !== lama.jenis) {
    const tetapan = await bacaTetapanTempah(db, params.organisasiId);
    if (!jenisAda(tetapan, params.jenis)) return gagal("ralat.tempah.sumber.jenis");
    set.jenis = params.jenis;
  }
  if (params.kapasiti !== undefined) {
    if (!kapasitiSah(params.kapasiti)) return gagal("ralat.tempah.sumber.kapasiti");
    if (params.kapasiti !== lama.kapasiti) set.kapasiti = params.kapasiti;
  }
  if (params.aktif !== undefined && params.aktif !== lama.aktif) set.aktif = params.aktif;

  const { aktif, ...lainLain } = set;
  const adaLain = Object.keys(lainLain).length > 0;
  if (!adaLain && aktif === undefined) return { ok: true, sumber: lama };

  const sekarang = (params.sekarang ?? new Date()).getTime();
  const baharu: RekodSumber = { ...lama, ...set, dikemas_kini_pada: sekarang };
  const sasaran = `sumber:${lama.id}`;

  await db.transaction(async (tx) => {
    await tx
      .update(sumber)
      .set({ ...set, dikemas_kini_pada: sekarang })
      .where(and(eq(sumber.id, lama.id), eq(sumber.organisasi_id, params.organisasiId)));

    if (adaLain) {
      const nama = { nama_ms: "namaMs", nama_en: "namaEn", jenis: "jenis", kapasiti: "kapasiti" } as const;
      const daripada: Record<string, unknown> = {};
      const kepada: Record<string, unknown> = {};
      for (const lajur of Object.keys(nama) as (keyof typeof nama)[]) {
        if (lajur in lainLain) {
          daripada[nama[lajur]] = lama[lajur];
          kepada[nama[lajur]] = baharu[lajur];
        }
      }
      await catatAudit(tx, {
        organisasiId: params.organisasiId,
        aktorId: params.aktorId,
        tindakan: "sumber.kemaskini",
        sasaran,
        butiran: { daripada, kepada },
      });
    }
    if (aktif !== undefined) {
      await catatAudit(tx, {
        organisasiId: params.organisasiId,
        aktorId: params.aktorId,
        tindakan: aktif ? "sumber.aktif" : "sumber.nyahaktif",
        sasaran,
        butiran: { daripada: { aktif: lama.aktif }, kepada: { aktif } },
      });
    }
  });
  return { ok: true, sumber: baharu };
}
