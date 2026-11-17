// Read side of the tempahan service: the day grid and "my tempahan". Re-exported from `tempahan.ts`.

import { bacaTetapan, type Db } from "@rangka/teras/pelayan";
import { and, asc, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { type StatusTempahan, sumber, tempahan } from "../db/skema";
import { statusMenyekat } from "../domain/bertindih";
import { julatHari } from "../domain/hari";
import { type Gagal, gagal } from "./hasil";

/** A taken slot as the day grid needs it. No booker, no note. */
export interface BarisHari {
  id: string;
  sumber_id: string;
  mula: number;
  tamat: number;
  tajuk: string | null;
  /** Always a blocking status (`menunggu` or `diluluskan`). */
  status: StatusTempahan;
}

/**
 * Blocking tempahan (`menunggu`, `diluluskan`) that overlap the local day `tarikh` in the organisation's zone,
 * optionally for one sumber and/or one type. Reads nothing about the booker.
 */
export async function senaraiTempahanHari(
  db: Pick<Db, "select">,
  p: { organisasiId: string; tarikh: string; sumberId?: string; jenis?: string },
): Promise<{ ok: true; tempahan: BarisHari[] } | Gagal> {
  const { zonMasa } = await bacaTetapan(db, p.organisasiId);
  const hari = julatHari(p.tarikh, zonMasa);
  if (hari === null) return gagal("ralat.tempah.tarikhTidakSah");

  const baris = await db
    .select({
      id: tempahan.id,
      sumber_id: tempahan.sumber_id,
      mula: tempahan.mula,
      tamat: tempahan.tamat,
      tajuk: tempahan.tajuk,
      status: tempahan.status,
    })
    .from(tempahan)
    .innerJoin(sumber, and(eq(sumber.organisasi_id, tempahan.organisasi_id), eq(sumber.id, tempahan.sumber_id)))
    .where(
      and(
        eq(tempahan.organisasi_id, p.organisasiId),
        inArray(tempahan.status, [...statusMenyekat]),
        lt(tempahan.mula, hari.tamat),
        gt(tempahan.tamat, hari.mula),
        p.sumberId === undefined ? undefined : eq(tempahan.sumber_id, p.sumberId),
        p.jenis === undefined ? undefined : eq(sumber.jenis, p.jenis),
      ),
    )
    .orderBy(asc(tempahan.mula), asc(tempahan.id));
  return { ok: true, tempahan: baris };
}

/** One of the user's own tempahan with the sumber names, status and rejection reason (R9). */
export interface BarisSaya {
  id: string;
  sumber_id: string;
  nama_ms: string;
  nama_en: string;
  mula: number;
  tamat: number;
  tajuk: string | null;
  status: StatusTempahan;
  sebab_tolak: string | null;
}

/** The user's own tempahan in the organisation, latest start first. `had` caps the number of rows. */
export async function senaraiTempahanSaya(
  db: Pick<Db, "select">,
  p: { organisasiId: string; penggunaId: string; had?: number },
): Promise<BarisSaya[]> {
  const soalan = db
    .select({
      id: tempahan.id,
      sumber_id: tempahan.sumber_id,
      nama_ms: sumber.nama_ms,
      nama_en: sumber.nama_en,
      mula: tempahan.mula,
      tamat: tempahan.tamat,
      tajuk: tempahan.tajuk,
      status: tempahan.status,
      sebab_tolak: tempahan.sebab_tolak,
    })
    .from(tempahan)
    .innerJoin(sumber, and(eq(sumber.organisasi_id, tempahan.organisasi_id), eq(sumber.id, tempahan.sumber_id)))
    .where(and(eq(tempahan.organisasi_id, p.organisasiId), eq(tempahan.pengguna_id, p.penggunaId)))
    .orderBy(desc(tempahan.mula), asc(tempahan.id));
  return p.had === undefined ? await soalan : await soalan.limit(p.had);
}
