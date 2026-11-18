// What the booking server action does, without Next: shape check, then `buatTempahan`, then a result the browser can
// receive. Kept apart from `app/**/tindakan.ts` so it can be tested with a DB and no request. The caller reads the
// session and passes `aktorId` and `organisasiId`; nothing from the client decides who is booking.

import type { ParamRalat } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import type { Julat } from "../domain/bertindih";
import { semakInputTempahan } from "../domain/borang";
import { formatMinit } from "../domain/paparan";
import { bacaanTempatan } from "../domain/waktu";
import { buatTempahan } from "./tempahan";

export interface ParamTempahDariBorang {
  organisasiId: string;
  aktorId: string;
  /** Untrusted body from the browser. */
  mentah: unknown;
  /** Form limit from config. */
  panjangTajukMaks: number;
  /** Organisation zone, to write the clashing range as local times. */
  zon: string;
  sekarang: Date;
}

/** Serialisable. `ralat` is a `ralat.*` key; `param` fills its placeholders. */
export type HasilTempah =
  | { ok: true; status: "menunggu" | "diluluskan" }
  | {
      ok: false;
      ralat: string;
      param?: ParamRalat;
      /** Only for `ralat.tempah.bertindih`: the clashing range as UTC instants, to mark cells. No booker data. */
      bertindih?: Julat;
    };

const TIADA_AKSES = "ralat.tiadaAkses";

function masaTempatan(zon: string, instan: number): string {
  return formatMinit(bacaanTempatan(zon, instan).minitHari);
}

export async function tempahDariBorang(db: Db, p: ParamTempahDariBorang): Promise<HasilTempah> {
  const input = semakInputTempahan(p.mentah, p.panjangTajukMaks);
  if (!input.ok) return { ok: false, ralat: input.kunci, ...(input.param === undefined ? {} : { param: input.param }) };

  try {
    const hasil = await buatTempahan(db, {
      organisasiId: p.organisasiId,
      aktorId: p.aktorId,
      sumberId: input.nilai.sumberId,
      tarikh: input.nilai.tarikh,
      mulaSlot: input.nilai.mulaSlot,
      tamatSlot: input.nilai.tamatSlot,
      tajuk: input.nilai.tajuk,
      sekarang: p.sekarang,
    });
    if (hasil.ok) {
      const status = hasil.tempahan.status === "menunggu" ? "menunggu" : "diluluskan";
      return { ok: true, status };
    }
    const mula = hasil.param?.mula;
    const tamat = hasil.param?.tamat;
    if (hasil.ralat === "ralat.tempah.bertindih" && typeof mula === "number" && typeof tamat === "number") {
      return {
        ok: false,
        ralat: hasil.ralat,
        param: { mula: masaTempatan(p.zon, mula), tamat: masaTempatan(p.zon, tamat) },
        bertindih: { mula, tamat },
      };
    }
    return { ok: false, ralat: hasil.ralat, ...(hasil.param === undefined ? {} : { param: hasil.param }) };
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return { ok: false, ralat: TIADA_AKSES };
    throw ralat;
  }
}
