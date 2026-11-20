// The one reader behind the attendance report and its CSV export (R13): the sesi of one period of one organisation with
// their expected lists and kehadiran records, and the counts of `binaLaporan`. READ ONLY, and no access check here: the
// callers (`lihatLaporanHadir`, `eksportLaporanHadir`) run `pastikanIzin` first. Every query filters `organisasi_id`
// (R1). The codes and the wrong-attempt counters are never selected.

import { type Gagal, gagal, type JenisTempoh, type Tempoh, tempohLaporan } from "@rangka/teras";
import { bacaTetapan, type Db, skema } from "@rangka/teras/pelayan";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { binaLaporan, type HasilLaporan, julatTempoh, type SesiLaporan } from "../domain/laporan";
import type { RekodKehadiranMentah } from "../domain/laporanCsv";

export interface ParamBacaLaporan {
  organisasiId: string;
  jenis: JenisTempoh;
  tarikh: string;
  sekarang: number;
  mulaMinggu: number;
  hadSesi: number;
}

/** The stored fields of a sesi that the end of the sesi needs. */
export interface RujukanSesi {
  status: "dibuka" | "ditutup";
  mula: number;
  panjangMinit: number;
  tamat: number | null;
}

export interface DataLaporan {
  tempoh: Tempoh;
  zonMasa: string;
  hasil: HasilLaporan;
  /** Stored fields by sesi id, for the sesi of the report. */
  rujukan: Map<string, RujukanSesi>;
  jangkaan: Map<string, string[]>;
  kehadiran: Map<string, RekodKehadiranMentah[]>;
  dipotong: boolean;
}

/** Display names by user id (ids come from rows of the organisation). */
export async function namaPengguna(db: Db, ids: readonly string[]): Promise<Map<string, string>> {
  const nama = new Map<string, string>();
  if (ids.length === 0) return nama;
  const baris = await db
    .select({ id: skema.pengguna.id, name: skema.pengguna.name })
    .from(skema.pengguna)
    .where(inArray(skema.pengguna.id, [...ids]));
  for (const u of baris) nama.set(u.id, u.name);
  return nama;
}

/** The period's data, or `ralat.hadir.tarikhTidakSah` for a date that is not real or out of range. */
export async function bacaDataLaporan(db: Db, p: ParamBacaLaporan): Promise<({ ok: true } & DataLaporan) | Gagal> {
  const tempoh = tempohLaporan(p.jenis, p.tarikh, p.mulaMinggu);
  if (tempoh === null) return gagal("ralat.hadir.tarikhTidakSah");
  const { zonMasa } = await bacaTetapan(db, p.organisasiId);
  const julat = julatTempoh(tempoh, zonMasa);
  if (julat === null) return gagal("ralat.hadir.tarikhTidakSah");

  const dibaca = await db
    .select({
      id: sesiHadir.id,
      tajuk: sesiHadir.tajuk,
      jenis: sesiHadir.jenis,
      mula: sesiHadir.mula,
      panjangMinit: sesiHadir.panjang_minit,
      status: sesiHadir.status,
      tamat: sesiHadir.tamat,
    })
    .from(sesiHadir)
    .where(
      and(
        eq(sesiHadir.organisasi_id, p.organisasiId),
        gte(sesiHadir.mula, julat.mula),
        lt(sesiHadir.mula, julat.tamat),
      ),
    )
    .orderBy(asc(sesiHadir.mula), asc(sesiHadir.id))
    .limit(p.hadSesi + 1);
  const dipotong = dibaca.length > p.hadSesi;
  const baris = dipotong ? dibaca.slice(0, p.hadSesi) : dibaca;
  const sesiIds = baris.map((b) => b.id);

  const [jangkaanBaris, kehadiranBaris] =
    sesiIds.length === 0
      ? [[], []]
      : await Promise.all([
          db
            .select({ sesiId: jangkaan.sesi_id, penggunaId: jangkaan.pengguna_id })
            .from(jangkaan)
            .where(and(eq(jangkaan.organisasi_id, p.organisasiId), inArray(jangkaan.sesi_id, sesiIds))),
          db
            .select({
              sesiId: kehadiran.sesi_id,
              penggunaId: kehadiran.pengguna_id,
              status: kehadiran.status,
              pada: kehadiran.pada,
              dijangka: kehadiran.dijangka,
              manual: kehadiran.manual,
            })
            .from(kehadiran)
            .where(and(eq(kehadiran.organisasi_id, p.organisasiId), inArray(kehadiran.sesi_id, sesiIds)))
            .orderBy(asc(kehadiran.pada), asc(kehadiran.id)),
        ]);

  const jangkaanIkutSesi = new Map<string, string[]>();
  for (const j of jangkaanBaris)
    jangkaanIkutSesi.set(j.sesiId, [...(jangkaanIkutSesi.get(j.sesiId) ?? []), j.penggunaId]);
  const kehadiranIkutSesi = new Map<string, RekodKehadiranMentah[]>();
  for (const { sesiId, ...rekod } of kehadiranBaris) {
    const senarai = kehadiranIkutSesi.get(sesiId) ?? [];
    senarai.push(rekod);
    kehadiranIkutSesi.set(sesiId, senarai);
  }

  const hasil = binaLaporan({
    tempoh,
    zonMasa,
    sekarang: p.sekarang,
    sesi: baris.map(
      (b): SesiLaporan => ({
        id: b.id,
        tajuk: b.tajuk,
        jenis: b.jenis,
        mula: b.mula,
        panjangMinit: b.panjangMinit,
        status: b.status,
        jangkaan: jangkaanIkutSesi.get(b.id) ?? [],
        kehadiran: kehadiranIkutSesi.get(b.id) ?? [],
      }),
    ),
  });
  const rujukan = new Map(
    baris.map((b) => [b.id, { status: b.status, mula: b.mula, panjangMinit: b.panjangMinit, tamat: b.tamat }] as const),
  );
  return {
    ok: true,
    tempoh,
    zonMasa,
    hasil,
    rujukan,
    jangkaan: jangkaanIkutSesi,
    kehadiran: kehadiranIkutSesi,
    dipotong,
  };
}
