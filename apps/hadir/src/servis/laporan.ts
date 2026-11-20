// Attendance report service (R13, R10): the sesi of one period of one organisation, with counts per sesi and per person.
// Pentadbir only (`lihatLaporan`); the check comes first, so a refused caller reads nothing. READ ONLY: no lazy-close write
// (a sesi past its end reads as closed through the pure rule), no audit (the export, `laporanEksport.ts`, audits). Every
// query filters `organisasi_id` (R1); the codes and the wrong-attempt counters are never selected, so the result holds no kod.
// The maths is `domain/laporan.ts` and the reads are `laporanBaca.ts` (shared with the export); this file joins the names.

import { type Gagal, type JenisTempoh, type Tempoh, tempohSebelum, tempohSelepas } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import type { BarisOrangLaporan, BarisSesiLaporan, JumlahLaporan } from "../domain/laporan";
import { pastikanIzin } from "./akses";
import { bacaDataLaporan, namaPengguna } from "./laporanBaca";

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

const bandingId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The people of a report with their names, ordered by name then id (shared with the export). */
export async function orangBernama(db: Db, orang: readonly BarisOrangLaporan[]): Promise<BarisOrangBernama[]> {
  const nama = await namaPengguna(
    db,
    orang.map((o) => o.penggunaId),
  );
  return orang
    .map((o): BarisOrangBernama => ({ ...o, nama: nama.get(o.penggunaId) ?? "" }))
    .sort((a, b) => a.nama.localeCompare(b.nama) || bandingId(a.penggunaId, b.penggunaId));
}

/**
 * The report for the week or month that contains the local date `tarikh`. A date that is not real or is out of range →
 * `ralat.hadir.tarikhTidakSah`. A non-member, or any role but pentadbir → `RalatAkses`.
 */
export async function lihatLaporanHadir(db: Db, p: ParamLaporanHadir): Promise<({ ok: true } & LaporanHadir) | Gagal> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatLaporan");
  const data = await bacaDataLaporan(db, p);
  if (!data.ok) return data;
  const { tempoh, zonMasa, hasil, dipotong } = data;
  return {
    ok: true,
    tempoh,
    sebelum: tempohSebelum(p.jenis, tempoh),
    selepas: tempohSelepas(p.jenis, tempoh),
    zonMasa,
    sesi: hasil.sesi,
    orang: await orangBernama(db, hasil.orang),
    jumlah: hasil.jumlah,
    dipotong,
  };
}
