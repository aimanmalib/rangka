// Attendance report maths (R13, R4). Pure: no DB, no React, no clock reads (`sekarang` is a parameter).
// The counts come from `kiraKehadiran` and the state rule from `keadaanBerkesan`; nothing is counted twice here.
// A sesi is FINAL when it is closed by hand or by its length. An open sesi, or one not yet started (a clock set back),
// is shown but never enters a per-person percentage or the total percentage. Extras never enter x, y or a percentage.

import { type JulatHari, julatHari, type Tempoh } from "@rangka/teras";
import { type InputKeadaan, keadaanBerkesan } from "./keadaan";
import { type BarisKiraan, kiraKehadiran, peratus } from "./kiraan";

/** A sesi as the report reads it. */
export interface SesiLaporan {
  id: string;
  tajuk: string;
  /** A `kunci` of the sesi types; the page resolves the label. */
  jenis: string;
  mula: number;
  panjangMinit: number;
  status: InputKeadaan["status"];
  /** The expected list (snapshot): user ids. */
  jangkaan: readonly string[];
  kehadiran: readonly BarisKiraan[];
}

export interface BarisSesiLaporan {
  sesiId: string;
  tajuk: string;
  jenis: string;
  mula: number;
  /** Size of the expected list. */
  y: number;
  hadir: number;
  lewat: number;
  tidakHadir: number;
  tambahan: number;
  /** `null` when `y = 0`. Not rounded. */
  peratus: number | null;
  muktamad: boolean;
}

export interface BarisOrangLaporan {
  penggunaId: string;
  /** Final sesi of the period the person was expected in. */
  dijangka: number;
  hadir: number;
  lewat: number;
  /** `hadir + lewat`. */
  hadirJumlah: number;
  /** `100 × hadirJumlah / dijangka`; `null` when `dijangka = 0`. Not rounded. */
  peratus: number | null;
  /** Not-final sesi the person is expected in: shown, never in the percentage. */
  belumMuktamad: number;
}

/** Totals over the FINAL sesi only. */
export interface JumlahLaporan {
  y: number;
  hadir: number;
  lewat: number;
  tidakHadir: number;
  tambahan: number;
  peratus: number | null;
  /** Sesi of the period that are not final. */
  bilBelumMuktamad: number;
}

export interface HasilLaporan {
  sesi: BarisSesiLaporan[];
  orang: BarisOrangLaporan[];
  jumlah: JumlahLaporan;
}

/** UTC range `[mula, tamat)` of the local days `dari` … `hingga` in `zonMasa`; `null` for a date that is not real. */
export function julatTempoh(tempoh: Tempoh, zonMasa: string): JulatHari | null {
  const awal = julatHari(tempoh.dari, zonMasa);
  const akhir = julatHari(tempoh.hingga, zonMasa);
  if (awal === null || akhir === null) return null;
  return { mula: awal.mula, tamat: akhir.tamat };
}

/**
 * A sesi belongs to the period when the local day of its `mula` lies from `dari` to `hingga`: `mula` is at or after
 * local midnight starting `dari` and before local midnight starting the day after `hingga`. The one rule for the
 * service query and the tests.
 */
export function sesiDalamTempoh(mula: number, tempoh: Tempoh, zonMasa: string): boolean {
  const julat = julatTempoh(tempoh, zonMasa);
  return julat !== null && julat.mula <= mula && mula < julat.tamat;
}

/** Final: closed by hand or by its length. Open and `belumMula` are not. */
export function adalahMuktamad(sesi: InputKeadaan, sekarang: number): boolean {
  const k = keadaanBerkesan(sesi, sekarang);
  return k.jenis === "ditutup" && (k.sebab === "manual" || k.sebab === "tamat");
}

const bandingId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

interface Timbunan {
  dijangka: number;
  hadir: number;
  lewat: number;
  belumMuktamad: number;
}

/** The report of the sesi of one period: per sesi, per person, and the total. Sesi outside the period are dropped. */
export function binaLaporan(p: {
  tempoh: Tempoh;
  zonMasa: string;
  sesi: readonly SesiLaporan[];
  sekarang: number;
}): HasilLaporan {
  const dalam = p.sesi
    .filter((s) => sesiDalamTempoh(s.mula, p.tempoh, p.zonMasa))
    .sort((a, b) => a.mula - b.mula || bandingId(a.id, b.id));

  const baris: BarisSesiLaporan[] = [];
  const orang = new Map<string, Timbunan>();
  for (const s of dalam) {
    const muktamad = adalahMuktamad(s, p.sekarang);
    const k = kiraKehadiran(s.jangkaan, s.kehadiran);
    baris.push({
      sesiId: s.id,
      tajuk: s.tajuk,
      jenis: s.jenis,
      mula: s.mula,
      y: k.y,
      hadir: k.hadir,
      lewat: k.lewat,
      tidakHadir: k.tidakHadir,
      tambahan: k.tambahan,
      peratus: k.peratus,
      muktamad,
    });

    // Only people on the expected list; the first kehadiran row of a person counts (as in `kiraKehadiran`).
    const pertama = new Map<string, BarisKiraan["status"]>();
    for (const r of s.kehadiran) if (!pertama.has(r.penggunaId)) pertama.set(r.penggunaId, r.status);
    for (const id of new Set(s.jangkaan)) {
      const t = orang.get(id) ?? { dijangka: 0, hadir: 0, lewat: 0, belumMuktamad: 0 };
      if (!muktamad) t.belumMuktamad += 1;
      else {
        t.dijangka += 1;
        const status = pertama.get(id);
        if (status === "hadir") t.hadir += 1;
        else if (status === "lewat") t.lewat += 1;
      }
      orang.set(id, t);
    }
  }

  const barisOrang = [...orang]
    .map(([penggunaId, t]): BarisOrangLaporan => {
      const hadirJumlah = t.hadir + t.lewat;
      return { penggunaId, ...t, hadirJumlah, peratus: peratus(hadirJumlah, t.dijangka) };
    })
    .sort((a, b) => bandingId(a.penggunaId, b.penggunaId));

  const akhir = baris.filter((b) => b.muktamad);
  const jumlah = akhir.reduce(
    (j, b) => ({
      y: j.y + b.y,
      hadir: j.hadir + b.hadir,
      lewat: j.lewat + b.lewat,
      tidakHadir: j.tidakHadir + b.tidakHadir,
      tambahan: j.tambahan + b.tambahan,
    }),
    { y: 0, hadir: 0, lewat: 0, tidakHadir: 0, tambahan: 0 },
  );
  return {
    sesi: baris,
    orang: barisOrang,
    jumlah: {
      ...jumlah,
      peratus: peratus(jumlah.hadir + jumlah.lewat, jumlah.y),
      bilBelumMuktamad: baris.length - akhir.length,
    },
  };
}
