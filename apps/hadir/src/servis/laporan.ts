// Attendance report service (R13, R10): the sesi of one period of one organisation, with counts per sesi and per person.
// Pentadbir only (`lihatLaporan`); the check comes first, so a refused caller reads nothing. READ ONLY: no lazy-close write
// (a sesi past its end reads as closed through the pure rule), no audit (the export of task 33 audits). Every query filters
// `organisasi_id` (R1). The codes and the wrong-attempt counters are never selected, so the result holds no kod.
// The maths is `domain/laporan.ts`; this file reads rows, hands them over and joins the names.

import {
  type Gagal,
  gagal,
  type JenisTempoh,
  type Tempoh,
  tempohLaporan,
  tempohSebelum,
  tempohSelepas,
} from "@rangka/teras";
import { bacaTetapan, type Db, skema } from "@rangka/teras/pelayan";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import {
  type BarisOrangLaporan,
  type BarisSesiLaporan,
  binaLaporan,
  type JumlahLaporan,
  julatTempoh,
  type SesiLaporan,
} from "../domain/laporan";
import { pastikanIzin } from "./akses";

export interface ParamLaporanHadir {
  organisasiId: string;
  aktorId: string;
  jenis: JenisTempoh;
  /** Any local date inside the wanted period, YYYY-MM-DD. */
  tarikh: string;
  sekarang: number;
  /** First weekday of a week (ISO number, 1 = Monday). From config, not from here. */
  mulaMinggu: number;
  /** Most sesi one report lists. From config, not from here. */
  hadSesi: number;
}

/** A person row with the display name joined in. */
export interface BarisOrangBernama extends BarisOrangLaporan {
  nama: string;
}

export interface LaporanHadir {
  tempoh: Tempoh;
  sebelum: Tempoh | null;
  selepas: Tempoh | null;
  zonMasa: string;
  sesi: BarisSesiLaporan[];
  orang: BarisOrangBernama[];
  jumlah: JumlahLaporan;
  /** More than `hadSesi` sesi started in the period: only the first `hadSesi` (by `mula`) are in the report. */
  dipotong: boolean;
}

/**
 * The report for the week or month that contains the local date `tarikh`. A date that is not real or is out of range →
 * `ralat.hadir.tarikhTidakSah`. A non-member, or any role but pentadbir → `RalatAkses`.
 */
export async function lihatLaporanHadir(db: Db, p: ParamLaporanHadir): Promise<({ ok: true } & LaporanHadir) | Gagal> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatLaporan");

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
            })
            .from(kehadiran)
            .where(and(eq(kehadiran.organisasi_id, p.organisasiId), inArray(kehadiran.sesi_id, sesiIds)))
            .orderBy(asc(kehadiran.pada), asc(kehadiran.id)),
        ]);

  const jangkaanIkutSesi = new Map<string, string[]>();
  for (const j of jangkaanBaris)
    jangkaanIkutSesi.set(j.sesiId, [...(jangkaanIkutSesi.get(j.sesiId) ?? []), j.penggunaId]);
  const kehadiranIkutSesi = new Map<string, SesiLaporan["kehadiran"][number][]>();
  for (const k of kehadiranBaris) {
    const senarai = kehadiranIkutSesi.get(k.sesiId) ?? [];
    senarai.push({ penggunaId: k.penggunaId, status: k.status });
    kehadiranIkutSesi.set(k.sesiId, senarai);
  }

  const hasil = binaLaporan({
    tempoh,
    zonMasa,
    sekarang: p.sekarang,
    sesi: baris.map(
      (b): SesiLaporan => ({
        ...b,
        jangkaan: jangkaanIkutSesi.get(b.id) ?? [],
        kehadiran: kehadiranIkutSesi.get(b.id) ?? [],
      }),
    ),
  });

  const idOrang = hasil.orang.map((o) => o.penggunaId);
  const nama = new Map<string, string>();
  if (idOrang.length > 0) {
    const pengguna = await db
      .select({ id: skema.pengguna.id, name: skema.pengguna.name })
      .from(skema.pengguna)
      .where(inArray(skema.pengguna.id, idOrang));
    for (const u of pengguna) nama.set(u.id, u.name);
  }
  const orang = hasil.orang
    .map((o): BarisOrangBernama => ({ ...o, nama: nama.get(o.penggunaId) ?? "" }))
    .sort(
      (a, b) =>
        a.nama.localeCompare(b.nama) || (a.penggunaId < b.penggunaId ? -1 : a.penggunaId > b.penggunaId ? 1 : 0),
    );

  return {
    ok: true,
    tempoh,
    sebelum: tempohSebelum(p.jenis, tempoh),
    selepas: tempohSelepas(p.jenis, tempoh),
    zonMasa,
    sesi: hasil.sesi,
    orang,
    jumlah: hasil.jumlah,
    dipotong,
  };
}
