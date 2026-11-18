// Read side of the tempahan service: the day grid and "my tempahan". Re-exported from `tempahan.ts`.

import { type Gagal, gagal } from "@rangka/teras";
import { bacaTetapan, type Db, skema } from "@rangka/teras/pelayan";
import { and, asc, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { type StatusTempahan, sumber, tempahan } from "../db/skema";
import { statusMenyekat } from "../domain/bertindih";
import { julatHari } from "../domain/hari";
import { boleh } from "../domain/izin";
import { pastikanIzin, perananDiperlukan } from "./akses";

/** A taken slot as the day grid needs it. No note. The booker's name only for a role that may see names (R10). */
export interface BarisHari {
  id: string;
  sumber_id: string;
  mula: number;
  tamat: number;
  tajuk: string | null;
  /** Always a blocking status (`menunggu` or `diluluskan`). */
  status: StatusTempahan;
  /** The booker's name. The key is absent unless the actor's role may see names; never sent to a pengguna. */
  penempah?: string;
}

/**
 * Blocking tempahan (`menunggu`, `diluluskan`) that overlap the local day `tarikh` in the organisation's zone,
 * optionally for one sumber and/or one type.
 * With `aktorId` the actor must be a member (`RalatAkses` otherwise) and `penempah` is filled for pentadbir and staf.
 * Without `aktorId` (seed, tests) nothing about the booker is read.
 */
export async function senaraiTempahanHari(
  db: Pick<Db, "select">,
  p: { organisasiId: string; aktorId?: string; tarikh: string; sumberId?: string; jenis?: string },
): Promise<{ ok: true; tempahan: BarisHari[] } | Gagal> {
  const peranan = p.aktorId === undefined ? null : await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatGrid");
  const { zonMasa } = await bacaTetapan(db, p.organisasiId);
  const hari = julatHari(p.tarikh, zonMasa);
  if (hari === null) return gagal("ralat.tempah.tarikhTidakSah");

  const bacaNama = boleh(peranan, "lihatNama");
  const baris = await db
    .select({
      id: tempahan.id,
      sumber_id: tempahan.sumber_id,
      mula: tempahan.mula,
      tamat: tempahan.tamat,
      tajuk: tempahan.tajuk,
      status: tempahan.status,
      pengguna_id: tempahan.pengguna_id,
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

  // The booker id never leaves this function. Names are read only for a role that may see them.
  const nama = new Map<string, string>();
  if (bacaNama && baris.length > 0) {
    const rujukan = await db
      .select({ id: skema.pengguna.id, nama: skema.pengguna.name })
      .from(skema.pengguna)
      .where(inArray(skema.pengguna.id, [...new Set(baris.map((b) => b.pengguna_id))]));
    for (const r of rujukan) nama.set(r.id, r.nama);
  }
  const hasil = baris.map(({ pengguna_id, ...lain }): BarisHari => {
    const penempah = nama.get(pengguna_id);
    return penempah === undefined ? lain : { ...lain, penempah };
  });
  return { ok: true, tempahan: hasil };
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

/**
 * The user's own tempahan in the organisation, latest start first. `had` caps the number of rows.
 * With `aktorId` the actor must be a member (`RalatAkses` otherwise).
 */
export async function senaraiTempahanSaya(
  db: Pick<Db, "select">,
  p: { organisasiId: string; aktorId?: string; penggunaId: string; had?: number },
): Promise<BarisSaya[]> {
  if (p.aktorId !== undefined) await perananDiperlukan(db, p.organisasiId, p.aktorId);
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
