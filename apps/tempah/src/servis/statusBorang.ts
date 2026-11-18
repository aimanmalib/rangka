// What the status server action does, without Next (R9, R10): shape check, then `ubahStatus`, then a result the browser
// can receive. Kept apart from `app/**/tindakan.ts` so it can be tested with a DB and no request. The caller reads the
// session and passes `aktorId` and `organisasiId`; nothing from the client decides who is acting or in which role.

import type { ParamRalat } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import type { StatusTempahan } from "../db/skema";
import { semakInputStatus } from "../domain/keputusan";
import { ubahStatus } from "./tempahan";

export interface ParamUbahDariBorang {
  organisasiId: string;
  aktorId: string;
  /** Untrusted body from the browser: `{ id, ke, sebab? }`. */
  mentah: unknown;
  /** Form limit from config. */
  panjangSebabMaks: number;
  sekarang: Date;
}

/** Serialisable. `ralat` is a `ralat.*` key; `param` fills its placeholders. */
export type HasilUbahBorang = { ok: true; status: StatusTempahan } | { ok: false; ralat: string; param?: ParamRalat };

const TIADA_AKSES = "ralat.tiadaAkses";

export async function ubahStatusDariBorang(db: Db, p: ParamUbahDariBorang): Promise<HasilUbahBorang> {
  const input = semakInputStatus(p.mentah, p.panjangSebabMaks);
  if (!input.ok) return { ok: false, ralat: input.kunci, ...(input.param === undefined ? {} : { param: input.param }) };

  try {
    const hasil = await ubahStatus(db, {
      organisasiId: p.organisasiId,
      aktorId: p.aktorId,
      id: input.nilai.id,
      ke: input.nilai.ke,
      sebab: input.nilai.sebab,
      sekarang: p.sekarang,
    });
    if (hasil.ok) return { ok: true, status: hasil.kepada };
    return { ok: false, ralat: hasil.ralat, ...(hasil.param === undefined ? {} : { param: hasil.param }) };
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return { ok: false, ralat: TIADA_AKSES };
    throw ralat;
  }
}
