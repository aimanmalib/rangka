// Utilisation report maths (R13). Pure: no DB, no React, no clock reads. Zone maths comes from `hari.ts` and `packages/teras/src/waktu/zon.ts`.
// Only `diluluskan` tempahan count as used. The period is cut at LOCAL midnight of the first day and of the day after the last.

import {
  hariMinggu,
  hariMingguTarikh,
  minitDariJam,
  type Tetapan,
  tambahHari,
  tarikhSah,
  tempatanKeUtc,
} from "@rangka/teras";
import type { StatusTempahan } from "../db/skema";
import { julatHari } from "./hari";

const MS_MINIT = 60_000;

/** The kinds of period the report can show. */
export const jenisTempoh = ["minggu", "bulan"] as const;
export type JenisTempoh = (typeof jenisTempoh)[number];

/** A period as local calendar dates, both ends included. */
export interface Tempoh {
  dari: string;
  hingga: string;
}

/** Dates the report accepts. Narrower than what `Date` can hold, so date arithmetic can never leave four-digit years. */
const tarikhPaling = "1970-01-01";
const tarikhPalingLewat = "2999-12-31";

function dalamHad(tarikh: string): boolean {
  return tarikhSah(tarikh) && tarikh >= tarikhPaling && tarikh <= tarikhPalingLewat;
}

/** Number of the weekday in ISO order: 1 = Monday … 7 = Sunday. */
function nomborHari(tarikh: string): number {
  const kunci = hariMingguTarikh(tarikh);
  return hariMinggu.indexOf(kunci) + 1;
}

function akhirBulan(tarikh: string): string {
  const tahun = Number(tarikh.slice(0, 4));
  const bulan = Number(tarikh.slice(5, 7));
  const [t, b] = bulan === 12 ? [tahun + 1, 1] : [tahun, bulan + 1];
  return tambahHari(`${String(t).padStart(4, "0")}-${String(b).padStart(2, "0")}-01`, -1);
}

/**
 * The period that contains `tarikh`. A week is the 7 local dates that start on `mulaMinggu` (ISO number, 1 = Monday);
 * a month runs from its first to its last day. `null` for a date that is not real or out of range, or a bad weekday.
 */
export function tempohLaporan(jenis: JenisTempoh, tarikh: string, mulaMinggu: number): Tempoh | null {
  if (!dalamHad(tarikh)) return null;
  if (jenis === "bulan") {
    const hasil = { dari: `${tarikh.slice(0, 7)}-01`, hingga: akhirBulan(tarikh) };
    return dalamHad(hasil.hingga) ? hasil : null;
  }
  if (!Number.isInteger(mulaMinggu) || mulaMinggu < 1 || mulaMinggu > 7) return null;
  const jarak = (nomborHari(tarikh) - mulaMinggu + 7) % 7;
  const dari = tambahHari(tarikh, -jarak);
  const hingga = tambahHari(dari, 6);
  return dalamHad(dari) && dalamHad(hingga) ? { dari, hingga } : null;
}

/** The period right before `tempoh` of the same kind, or `null` when it would leave the accepted dates. */
export function tempohSebelum(jenis: JenisTempoh, tempoh: Tempoh): Tempoh | null {
  if (!dalamHad(tempoh.dari) || !dalamHad(tempoh.hingga)) return null;
  if (jenis === "bulan") return tempohLaporan("bulan", tambahHari(tempoh.dari, -1), 1);
  const dari = tambahHari(tempoh.dari, -7);
  const hingga = tambahHari(tempoh.dari, -1);
  return dalamHad(dari) ? { dari, hingga } : null;
}

/** The period right after `tempoh` of the same kind, or `null` when it would leave the accepted dates. */
export function tempohSelepas(jenis: JenisTempoh, tempoh: Tempoh): Tempoh | null {
  if (!dalamHad(tempoh.dari) || !dalamHad(tempoh.hingga)) return null;
  if (jenis === "bulan") return tempohLaporan("bulan", tambahHari(tempoh.hingga, 1), 1);
  const dari = tambahHari(tempoh.hingga, 1);
  const hingga = tambahHari(tempoh.hingga, 7);
  return dalamHad(hingga) ? { dari, hingga } : null;
}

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
  if (!dalamHad(p.dari) || !dalamHad(p.hingga) || p.dari > p.hingga) return null;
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
