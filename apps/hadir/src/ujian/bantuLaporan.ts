// Rows for the tests of the report and its export (`laporan.test.ts`, `laporanEksport.test.ts`). Tests only. Invented data.

import type { Db } from "@rangka/teras/pelayan";
import { kehadiran } from "../db/skema";
import { MINIT } from "./bantuSesi";
import { masukkanSesi, type OrganisasiContoh } from "./fixture";

/** Planned length of the sesi below, in minutes. */
export const PANJANG_LAPORAN = 30;
/** Tuesday 2030-01-08 09:00 in Kuala Lumpur. */
export const SELASA_PAGI = Date.UTC(2030, 0, 8, 1);

/** A sesi closed by hand `PANJANG_LAPORAN` minutes after it started, or one stored open. */
export function sesiLaporan(
  db: Db,
  id: string,
  org: OrganisasiContoh,
  mula: number,
  jangkaan: string[] = [],
  buka = false,
) {
  return masukkanSesi(db, {
    id,
    organisasiId: org.id,
    pembukaId: org.staf,
    mula,
    jangkaan,
    panjangMinit: PANJANG_LAPORAN,
    ...(buka ? {} : { tamat: mula + PANJANG_LAPORAN * MINIT }),
  });
}

/** One kehadiran record, a minute after `SELASA_PAGI`, `hadir` and expected unless `ganti` says otherwise. */
export async function tandaLaporan(
  db: Db,
  org: OrganisasiContoh,
  sesiId: string,
  penggunaId: string,
  ganti: Partial<typeof kehadiran.$inferInsert> = {},
): Promise<void> {
  await db.insert(kehadiran).values({
    id: `k-${sesiId}-${penggunaId}`,
    organisasi_id: org.id,
    sesi_id: sesiId,
    pengguna_id: penggunaId,
    status: "hadir",
    pada: SELASA_PAGI + MINIT,
    dijangka: true,
    manual: false,
    ditanda_oleh: null,
    ...ganti,
  });
}
