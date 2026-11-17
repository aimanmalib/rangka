// Limits a new tempahan must respect (R3, R6). Pure: the first violated rule wins and its limit comes from settings.

import type { Tetapan } from "@rangka/teras";
import { tambahHari, tarikhDiZon } from "@rangka/teras";
import type { TetapanTempah } from "../tetapan/skema";
import { hariMingguTarikh, minitDariJam, tarikhSah } from "./waktu";

/** A translated error: `kunci` is a `ralat.*` message key, `param` fills its placeholders. */
export interface RalatDomain {
  kunci: string;
  param?: Readonly<Record<string, string | number>>;
}

export interface ParamHad {
  /** Local date of the booking, YYYY-MM-DD. */
  tarikh: string;
  zon: string;
  waktuOperasi: Tetapan["waktuOperasi"];
  tetapan: Pick<TetapanTempah, "panjangSlotMinit" | "panjangMaksMinit" | "hariKeHadapan">;
  /** UTC instants of the requested range, and the same range as local minutes since midnight. */
  mula: number;
  tamat: number;
  mulaMinit: number;
  tamatMinit: number;
  sekarang: Date;
}

/** `null` when the request is within every limit, otherwise the first violated rule. */
export function semakHad(p: ParamHad): RalatDomain | null {
  if (!tarikhSah(p.tarikh)) return { kunci: "ralat.tempah.tarikhTidakSah" };
  if (p.tamat <= p.mula) return { kunci: "ralat.tempah.julatSongsang" };

  const waktu = p.waktuOperasi[hariMingguTarikh(p.tarikh)];
  if (waktu === null) return { kunci: "ralat.tempah.hariTutup" };

  const buka = minitDariJam(waktu.buka);
  const tutup = minitDariJam(waktu.tutup);
  if (p.mulaMinit < buka || p.tamatMinit > tutup) return { kunci: "ralat.tempah.luarWaktuOperasi" };

  const slot = p.tetapan.panjangSlotMinit;
  if ((p.mulaMinit - buka) % slot !== 0 || (p.tamatMinit - buka) % slot !== 0) {
    return { kunci: "ralat.tempah.sempadanSlot" };
  }

  if (p.mula <= p.sekarang.getTime()) return { kunci: "ralat.tempah.masaLepas" };

  const had = p.tetapan.hariKeHadapan;
  if (p.tarikh > tambahHari(tarikhDiZon(p.sekarang, p.zon), had)) {
    return { kunci: "ralat.tempah.hariKeHadapan", param: { had } };
  }

  const panjangMaks = p.tetapan.panjangMaksMinit;
  if (p.tamat - p.mula > panjangMaks * 60_000) {
    return { kunci: "ralat.tempah.panjangMaks", param: { had: panjangMaks } };
  }
  return null;
}
