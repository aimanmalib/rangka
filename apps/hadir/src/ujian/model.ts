// Reference model of Hadir for the model-based tests (P6, P8, P9, P14 and P16 of design.md). It is written from the rules of
// the design, not from any implementation: windows come from the integer formula, a person has one first row, wrong
// attempts and the lockout are counted per (sesi, person), and the typed value is compared with the codes the
// implementation stored (the model never draws a code). Time is a parameter; the model never reads a clock.

import type { TetapanHadir } from "../tetapan/skema";
import type {
  BarisKehadiran,
  HasilDaftar,
  HasilTanda,
  HasilTutup,
  KodTersimpan,
  PilihanJalan,
  SesiAwal,
} from "./jenis";

const MS_SEHARI = 86_400_000;

/** Window index: `floor((sekarang - mula) / (saatPutaran * 1000))`, or `null` before `mula`. */
export function indeksModel(mula: number, saatPutaran: number, sekarang: number): number | null {
  return sekarang < mula ? null : Math.floor((sekarang - mula) / (saatPutaran * 1000));
}

/** Seconds left of a lockout, rounded up so a person is never told 0 while still locked. */
export function saatBaki(kunciHingga: number, sekarang: number): number {
  return Math.ceil((kunciHingga - sekarang) / 1000);
}

interface SesiModel {
  id: string;
  pembukaId: string;
  mula: number;
  panjangMs: number;
  status: "dibuka" | "ditutup";
  tamat: number | null;
  setelan: Pick<TetapanHadir, "panjangKod" | "saatPutaran" | "grace" | "hadSalah" | "saatKunci" | "lewatMinit">;
  jangkaan: Set<string>;
  baris: Map<string, BarisKehadiran>;
  cubaan: Map<string, { bil: number; kunciHingga: number | null }>;
}

export class ModelHadir {
  private readonly sesi = new Map<string, SesiModel>();
  private readonly anggota: Set<string>;

  constructor(private readonly pilihan: PilihanJalan) {
    this.anggota = new Set(pilihan.orang.map((o) => o.id));
  }

  buka(awal: SesiAwal): void {
    const { panjangKod, saatPutaran, grace, hadSalah, saatKunci, lewatMinit } = this.pilihan.setelan;
    this.sesi.set(awal.id, {
      id: awal.id,
      pembukaId: awal.pembukaId,
      mula: awal.mula,
      panjangMs: awal.panjangMinit * 60_000,
      status: "dibuka",
      tamat: null,
      setelan: { panjangKod, saatPutaran, grace, hadSalah, saatKunci, lewatMinit },
      jangkaan: new Set(awal.jangkaanIds),
      baris: new Map(),
      cubaan: new Map(),
    });
  }

  /** Window index of a sesi at `sekarang`, `null` before its `mula` or for an unknown sesi. */
  tetingkap(id: string, sekarang: number): number | null {
    const s = this.sesi.get(id);
    return s ? indeksModel(s.mula, s.setelan.saatPutaran, sekarang) : null;
  }

  /** Closed by a manual close or by a request that saw it past its length (the lazy close). */
  ditutup(id: string): boolean {
    return this.sesi.get(id)?.status === "ditutup";
  }

  /** Effective state at `sekarang`. A request that finds an open sesi past its length closes it, with `tamat = mula + panjang`. */
  private keadaan(s: SesiModel, sekarang: number): "dibuka" | "ditutup" | "belumMula" {
    if (s.status === "ditutup") return "ditutup";
    if (sekarang >= s.mula + s.panjangMs) {
      s.status = "ditutup";
      s.tamat = s.mula + s.panjangMs;
      return "ditutup";
    }
    return sekarang < s.mula ? "belumMula" : "dibuka";
  }

  private baris(s: SesiModel, penggunaId: string, sekarang: number, manual: boolean): BarisKehadiran {
    const lewat = sekarang - s.mula > s.setelan.lewatMinit * 60_000;
    const baris: BarisKehadiran = {
      penggunaId,
      status: lewat ? "lewat" : "hadir",
      pada: sekarang,
      dijangka: s.jangkaan.has(penggunaId),
      manual,
      ditandaOleh: manual ? s.pembukaId : null,
    };
    s.baris.set(penggunaId, baris);
    return baris;
  }

  /** The check-in algorithm of the design, steps 1 to 7, with the stored codes read after the implementation ran. */
  daftar(id: string, aktorId: string, kod: string, sekarang: number, tersimpan: readonly KodTersimpan[]): HasilDaftar {
    if (!this.anggota.has(aktorId)) return { jenis: "bukanAhli" };
    const s = this.sesi.get(id);
    if (!s) return { jenis: "tidakDijumpai" };
    const keadaan = this.keadaan(s, sekarang);
    if (keadaan === "ditutup") return { jenis: "sesiDitutup" };
    if (keadaan === "belumMula") return { jenis: "belumMula" };

    const ada = s.baris.get(aktorId);
    if (ada) return { jenis: "sudahHadir", pada: ada.pada };

    const cubaan = s.cubaan.get(aktorId) ?? { bil: 0, kunciHingga: null };
    if (cubaan.kunciHingga !== null && cubaan.kunciHingga > sekarang) {
      return { jenis: "terkunci", saat: saatBaki(cubaan.kunciHingga, sekarang) };
    }
    if (cubaan.kunciHingga !== null) {
      cubaan.bil = 0;
      cubaan.kunciHingga = null;
    }

    const n = indeksModel(s.mula, s.setelan.saatPutaran, sekarang);
    const diterima = n === null ? [] : s.setelan.grace === 1 && n >= 1 ? [n, n - 1] : [n];
    const bentukSah = new RegExp(`^[0-9]{${s.setelan.panjangKod}}$`).test(kod);
    const padan = bentukSah && tersimpan.some((t) => diterima.includes(t.tetingkap) && t.kod === kod);
    if (!padan) {
      cubaan.bil += 1;
      // The attempt that reaches the limit is itself a wrong code; the lockout refuses the attempts after it.
      if (cubaan.bil >= s.setelan.hadSalah) cubaan.kunciHingga = sekarang + s.setelan.saatKunci * 1000;
      s.cubaan.set(aktorId, cubaan);
      return { jenis: "kodSalah" };
    }
    s.cubaan.delete(aktorId);
    const b = this.baris(s, aktorId, sekarang, false);
    return { jenis: "ok", pada: b.pada, status: b.status, dijangka: b.dijangka };
  }

  /** Manual close by the opener. Closing before `mula` sets `tamat = mula`, so `tamat >= mula` always holds. */
  tutup(id: string, aktorId: string, sekarang: number): HasilTutup {
    if (!this.anggota.has(aktorId)) return { jenis: "bukanAhli" };
    const s = this.sesi.get(id);
    if (!s) return { jenis: "tidakDijumpai" };
    if (this.keadaan(s, sekarang) === "ditutup") return { jenis: "sesiDitutup" };
    s.status = "ditutup";
    s.tamat = Math.max(sekarang, s.mula);
    return { jenis: "ok" };
  }

  /** Manual mark: while open, or until `hariTandaManual` days after `tamat` (inclusive); the first row of a person stays. */
  tandaManual(id: string, sasaranId: string, sekarang: number): HasilTanda {
    const s = this.sesi.get(id);
    if (!s) return { jenis: "tidakDijumpai" };
    const keadaan = this.keadaan(s, sekarang);
    if (keadaan === "belumMula") return { jenis: "belumMula" };
    if (keadaan === "ditutup" && sekarang > (s.tamat ?? s.mula) + this.pilihan.setelan.hariTandaManual * MS_SEHARI) {
      return { jenis: "sudahLepas" };
    }
    if (!this.anggota.has(sasaranId)) return { jenis: "bukanAhli" };
    const ada = s.baris.get(sasaranId);
    if (ada) return { jenis: "sudahHadir", pada: ada.pada };
    const b = this.baris(s, sasaranId, sekarang, true);
    return { jenis: "ok", pada: b.pada, status: b.status, dijangka: b.dijangka };
  }

  /** The first row of each person, sorted by person. */
  kehadiran(id: string): BarisKehadiran[] {
    const s = this.sesi.get(id);
    return s ? [...s.baris.values()].sort((a, b) => a.penggunaId.localeCompare(b.penggunaId)) : [];
  }
}
