// CSV export of the attendance report (R13, R10, R14): the rows of ONE kind for exactly the sesi the report page shows
// (same period, same `hadSesi` cut, same order), and ONE audit row after the reads. Pentadbir only: `pastikanIzin` runs
// first, so a refused caller reads nothing and writes no audit. Reads are `laporanBaca.ts` (shared with the page); this file
// adds nothing but the record fields of the `kehadiran` kind (`pada`, `manual`, `dijangka`, names). It never selects
// `kod_tetingkap` or `cubaan_kod`, and the audit row holds no kod, no typed value and no name.

import type { Gagal, JenisTempoh, Tempoh } from "@rangka/teras";
import { catatAudit, type Db } from "@rangka/teras/pelayan";
import {
  barisKehadiranEksport,
  type DataEksport,
  type DataKehadiranSesi,
  type JenisBaris,
  tamatLaporan,
} from "../domain/laporanCsv";
import { pastikanIzin } from "./akses";
import { orangBernama, type ParamLaporanHadir } from "./laporan";
import { bacaDataLaporan, namaPengguna } from "./laporanBaca";

export interface ParamEksportHadir extends ParamLaporanHadir {
  baris: JenisBaris;
}

export interface HasilEksportHadir {
  jenis: JenisTempoh;
  tempoh: Tempoh;
  zonMasa: string;
  data: DataEksport;
  dipotong: boolean;
}

/**
 * The export rows of one kind for the period, then one `laporan.hadir.eksport` audit row. A date that is not real →
 * `ralat.hadir.tarikhTidakSah` (no audit). A non-member, or any role but pentadbir → `RalatAkses`.
 * An empty period is a success with no rows (a stale link is not an error); it is audited like any export.
 */
export async function eksportLaporanHadir(
  db: Db,
  p: ParamEksportHadir,
): Promise<({ ok: true } & HasilEksportHadir) | Gagal> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatLaporan");
  const baca = await bacaDataLaporan(db, p);
  if (!baca.ok) return baca;
  const { tempoh, zonMasa, hasil, dipotong } = baca;

  let data: DataEksport;
  if (p.baris === "sesi") {
    data = {
      baris: "sesi",
      rows: hasil.sesi.map((b) => {
        const r = baca.rujukan.get(b.sesiId);
        return { ...b, tamat: r === undefined ? null : tamatLaporan(r, b.muktamad) };
      }),
    };
  } else if (p.baris === "orang") {
    data = { baris: "orang", rows: await orangBernama(db, hasil.orang) };
  } else {
    const ikutSesi = new Map<string, DataKehadiranSesi>();
    const ids = new Set<string>();
    for (const b of hasil.sesi) {
      const jangkaan = baca.jangkaan.get(b.sesiId) ?? [];
      const kehadiran = baca.kehadiran.get(b.sesiId) ?? [];
      ikutSesi.set(b.sesiId, { jangkaan, kehadiran });
      for (const id of jangkaan) ids.add(id);
      for (const k of kehadiran) ids.add(k.penggunaId);
    }
    const nama = await namaPengguna(db, [...ids]);
    data = { baris: "kehadiran", rows: barisKehadiranEksport(hasil.sesi, ikutSesi, nama) };
  }

  await catatAudit(db, {
    organisasiId: p.organisasiId,
    aktorId: p.aktorId,
    tindakan: "laporan.hadir.eksport",
    sasaran: `laporan:${p.jenis}:${tempoh.dari}:${tempoh.hingga}`,
    butiran: { tempoh: p.jenis, baris: p.baris, dari: tempoh.dari, hingga: tempoh.hingga, bilBaris: data.rows.length },
  });
  return { ok: true, jenis: p.jenis, tempoh, zonMasa, data, dipotong };
}
