// Utilisation report service (R13). Reads one organisation's sumber, settings and approved tempahan, then hands them to
// the pure maths in `domain/penggunaan.ts`. Every query is scoped by `organisasiId` (R1). Pentadbir only (`lihatLaporan`).

import { bacaTetapan, type Db } from "@rangka/teras/pelayan";
import { and, eq, gt, lt } from "drizzle-orm";
import { tempahan } from "../db/skema";
import { julatHari } from "../domain/hari";
import {
  hitungPenggunaan,
  type JenisTempoh,
  type PenggunaanSumber,
  type Tempoh,
  tempohLaporan,
} from "../domain/penggunaan";
import { pastikanIzin } from "./akses";
import { type Gagal, gagal } from "./hasil";
import { senaraiSumber } from "./sumber";

/** One row of the report: the sumber as it is listed elsewhere, and its figures for the period. */
export interface BarisLaporan extends PenggunaanSumber {
  nama_ms: string;
  nama_en: string;
  jenis: string;
  aktif: boolean;
}

export interface Laporan {
  jenis: JenisTempoh;
  tempoh: Tempoh;
  baris: BarisLaporan[];
  /** Sum of the rows; `peratus` is the overall utilisation of the listed sumber. */
  jumlah: Omit<PenggunaanSumber, "sumberId">;
}

/**
 * The report for the week or month that contains the local date `tarikh`.
 * Active sumber are always listed; an inactive one only when it has an approved tempahan in the period.
 * `mulaMinggu` is the first weekday of a week (ISO number, 1 = Monday) and comes from config, not from here.
 * A date that is not real or is out of range → `ralat.tempah.tarikhTidakSah`. A non-member or a role without
 * `lihatLaporan` → `RalatAkses`.
 */
export async function laporanPenggunaan(
  db: Db,
  p: { organisasiId: string; aktorId: string; jenis: JenisTempoh; tarikh: string; mulaMinggu: number },
): Promise<({ ok: true } & Laporan) | Gagal> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatLaporan");

  const tempoh = tempohLaporan(p.jenis, p.tarikh, p.mulaMinggu);
  if (tempoh === null) return gagal("ralat.tempah.tarikhTidakSah");

  const { zonMasa, waktuOperasi } = await bacaTetapan(db, p.organisasiId);
  const awal = julatHari(tempoh.dari, zonMasa);
  const akhir = julatHari(tempoh.hingga, zonMasa);
  if (awal === null || akhir === null) return gagal("ralat.tempah.tarikhTidakSah");

  const [semuaSumber, diluluskan] = await Promise.all([
    senaraiSumber(db, { organisasiId: p.organisasiId, termasukTidakAktif: true }),
    db
      .select({ sumberId: tempahan.sumber_id, mula: tempahan.mula, tamat: tempahan.tamat, status: tempahan.status })
      .from(tempahan)
      .where(
        and(
          eq(tempahan.organisasi_id, p.organisasiId),
          eq(tempahan.status, "diluluskan"),
          lt(tempahan.mula, akhir.tamat),
          gt(tempahan.tamat, awal.mula),
        ),
      ),
  ]);

  const adaTempahan = new Set(diluluskan.map((t) => t.sumberId));
  const disenarai = semuaSumber.filter((s) => s.aktif || adaTempahan.has(s.id));
  const hasil = hitungPenggunaan({
    ...tempoh,
    zonMasa,
    waktuOperasi,
    sumberIds: disenarai.map((s) => s.id),
    tempahan: diluluskan,
  });
  if (hasil === null) return gagal("ralat.tempah.tarikhTidakSah");

  const baris = disenarai.map((s, i): BarisLaporan => {
    const angka = hasil.baris[i];
    if (angka === undefined) throw new Error("report row missing for a listed sumber");
    return { ...angka, nama_ms: s.nama_ms, nama_en: s.nama_en, jenis: s.jenis, aktif: s.aktif };
  });
  return { ok: true, jenis: p.jenis, tempoh: hasil.tempoh, baris, jumlah: hasil.jumlah };
}
