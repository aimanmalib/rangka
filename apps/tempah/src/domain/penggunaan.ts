// Utilisation report maths (R13). Pure: no DB, no React, no clock reads. Zone maths comes from `@rangka/teras` (`julatHari`, `tempatanKeUtc`).
// Only `diluluskan` tempahan count as used. The period is cut at LOCAL midnight of the first day and of the day after the last.

import {
  hariMingguTarikh,
  julatHari,
  minitDariJam,
  type Tempoh,
  type Tetapan,
  tambahHari,
  tarikhDalamHad,
  tempatanKeUtc,
} from "@rangka/teras";
import type { StatusTempahan } from "../db/skema";

const MS_MINIT = 60_000;

/** A tempahan as the report reads it: UTC epoch ms, as stored. */
export interface TempahanLaporan {
  sumberId: string;
  mula: number;
  tamat: number;
  status: StatusTempahan;
}

export interface PenggunaanSumber {
  sumberId: string;
  /** Approved tempahan that intersect the period. */
  bil: number;
  /** Minutes of approved tempahan inside the period. */
  minitDitempah: number;
  /** Real minutes between local opening and closing, summed over the period. */
  minitTersedia: number;
  /** `minitDitempah / minitTersedia × 100` to one decimal; `null` when nothing was available. */
  peratus: number | null;
}

export interface HasilPenggunaan {
  tempoh: Tempoh;
  baris: PenggunaanSumber[];
  /** Sum over the rows. `minitTersedia` is the sum too, so `peratus` is the overall utilisation of the listed sumber. */
  jumlah: Omit<PenggunaanSumber, "sumberId">;
}

/** Percentage to one decimal, `null` when the denominator is not positive. Never NaN or Infinity. */
export function peratusPenggunaan(minitDitempah: number, minitTersedia: number): number | null {
  if (!(minitTersedia > 0)) return null;
  return Math.round((minitDitempah / minitTersedia) * 1000) / 10;
}

/** First instant of a local time that exists: the requested minute, or the next one when it falls in a clock gap. */
function instanBermula(tarikh: string, minit: number, zon: string): number | null {
  for (let m = minit; m < 24 * 60; m++) {
    const instan = tempatanKeUtc(tarikh, m, zon);
    if (instan !== null) return instan;
  }
  return null;
}

/** Real minutes of the opening window of one local date; 0 when closed. */
function minitBuka(tarikh: string, waktuOperasi: Tetapan["waktuOperasi"], zon: string): number {
  const hari = waktuOperasi[hariMingguTarikh(tarikh)];
  if (hari === null) return 0;
  const buka = instanBermula(tarikh, minitDariJam(hari.buka), zon);
  const tutup = instanBermula(tarikh, minitDariJam(hari.tutup), zon);
  if (buka === null || tutup === null || tutup <= buka) return 0;
  return (tutup - buka) / MS_MINIT;
}

/**
 * Utilisation per sumber for the local dates `dari` … `hingga`. Every id in `sumberIds` gets a row, in that order;
 * tempahan of other sumber are ignored. `null` when a date is not real or `dari` is after `hingga`.
 */
export function hitungPenggunaan(p: {
  dari: string;
  hingga: string;
  zonMasa: string;
  waktuOperasi: Tetapan["waktuOperasi"];
  sumberIds: readonly string[];
  tempahan: readonly TempahanLaporan[];
}): HasilPenggunaan | null {
  if (!tarikhDalamHad(p.dari) || !tarikhDalamHad(p.hingga) || p.dari > p.hingga) return null;
  const awal = julatHari(p.dari, p.zonMasa);
  const akhir = julatHari(p.hingga, p.zonMasa);
  if (awal === null || akhir === null) return null;

  let minitTersedia = 0;
  for (let hari = p.dari; hari <= p.hingga; hari = tambahHari(hari, 1)) {
    minitTersedia += minitBuka(hari, p.waktuOperasi, p.zonMasa);
  }

  const ms = new Map<string, { bil: number; ms: number }>(p.sumberIds.map((id) => [id, { bil: 0, ms: 0 }]));
  for (const t of p.tempahan) {
    if (t.status !== "diluluskan") continue;
    const jumlah = ms.get(t.sumberId);
    if (jumlah === undefined) continue;
    const sepunya = Math.min(t.tamat, akhir.tamat) - Math.max(t.mula, awal.mula);
    if (sepunya <= 0) continue;
    jumlah.bil += 1;
    jumlah.ms += sepunya;
  }

  const baris = p.sumberIds.map((sumberId): PenggunaanSumber => {
    const j = ms.get(sumberId) ?? { bil: 0, ms: 0 };
    const minitDitempah = j.ms / MS_MINIT;
    return {
      sumberId,
      bil: j.bil,
      minitDitempah,
      minitTersedia,
      peratus: peratusPenggunaan(minitDitempah, minitTersedia),
    };
  });

  const jumlahBil = baris.reduce((n, b) => n + b.bil, 0);
  const jumlahDitempah = baris.reduce((n, b) => n + b.minitDitempah, 0);
  const jumlahTersedia = baris.reduce((n, b) => n + b.minitTersedia, 0);
  return {
    tempoh: { dari: p.dari, hingga: p.hingga },
    baris,
    jumlah: {
      bil: jumlahBil,
      minitDitempah: jumlahDitempah,
      minitTersedia: jumlahTersedia,
      peratus: peratusPenggunaan(jumlahDitempah, jumlahTersedia),
    },
  };
}
