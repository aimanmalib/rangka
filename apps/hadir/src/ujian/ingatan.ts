// A small in-memory `PelaksanaHadir` that follows the rules of the design. It exists to test the runner (`servis.ts`): the
// model and this class are written separately (windows are keyed by their start instant here, by an index in the model),
// so agreement between them is a real check. `rosak` switches on one deliberate fault, so a test can see the runner report it.
// It is not a stand-in for the services: no database, no audit, no concurrency.

import type {
  BarisKehadiran,
  HasilDaftar,
  HasilTanda,
  HasilTutup,
  KodTersimpan,
  ParamBuka,
  PelaksanaHadir,
} from "./jenis";
import type { Acak } from "./penjana";

/** `duaBaris`: a second check-in by one person adds a second row. `kodLama`: a code two windows old is still accepted. */
export type Kerosakan = "duaBaris" | "kodLama";

interface SesiIngatan {
  p: ParamBuka;
  tamat: number | null;
  /** Code by the start instant of its window. */
  kod: Map<number, string>;
  baris: BarisKehadiran[];
  salah: Map<string, { bil: number; hingga: number | null }>;
}

const HARI = 86_400_000;

export class PelaksanaIngatan implements PelaksanaHadir {
  private kini = 0;
  private readonly sesi = new Map<string, SesiIngatan>();

  constructor(
    private readonly anggota: ReadonlySet<string>,
    private readonly acak: Acak,
    private readonly rosak?: Kerosakan,
  ) {}

  async majuMasa(sekarang: number): Promise<void> {
    this.kini = sekarang;
  }

  async buka(p: ParamBuka): Promise<void> {
    this.sesi.set(p.id, { p, tamat: null, kod: new Map(), baris: [], salah: new Map() });
  }

  private putaran(s: SesiIngatan): number {
    return s.p.setelan.saatPutaran * 1000;
  }

  /** `buka`, `tutup` or `belum`. Sweeps a sesi found past its length. */
  private periksa(s: SesiIngatan): "buka" | "tutup" | "belum" {
    const hujung = s.p.mula + s.p.panjangMinit * 60_000;
    if (s.tamat === null && this.kini >= hujung) {
      s.tamat = hujung;
      s.kod.clear();
    }
    if (s.tamat !== null) return "tutup";
    return this.kini < s.p.mula ? "belum" : "buka";
  }

  private mulaTetingkap(s: SesiIngatan): number {
    return this.kini - ((this.kini - s.p.mula) % this.putaran(s));
  }

  /** The code of the current window; drawn once, never equal to the code of a neighbouring window. */
  private kodSemasa(s: SesiIngatan): string {
    const mula = this.mulaTetingkap(s);
    const ada = s.kod.get(mula);
    if (ada !== undefined) return ada;
    const tepi = [s.kod.get(mula - this.putaran(s)), s.kod.get(mula + this.putaran(s))];
    const panjang = s.p.setelan.panjangKod;
    let kod: string;
    do kod = String(this.acak(10 ** panjang)).padStart(panjang, "0");
    while (tepi.includes(kod));
    s.kod.set(mula, kod);
    return kod;
  }

  async tunjukKod(sesiId: string): Promise<string | null> {
    const s = this.sesi.get(sesiId);
    return s && this.periksa(s) === "buka" ? this.kodSemasa(s) : null;
  }

  async kodTersimpan(sesiId: string): Promise<KodTersimpan[]> {
    const s = this.sesi.get(sesiId);
    if (!s) return [];
    return [...s.kod].map(([mula, kod]) => ({ tetingkap: (mula - s.p.mula) / this.putaran(s), kod }));
  }

  async senaraiKehadiran(sesiId: string): Promise<BarisKehadiran[]> {
    return (this.sesi.get(sesiId)?.baris ?? []).map((b) => ({ ...b }));
  }

  private tambah(s: SesiIngatan, penggunaId: string, ditandaOleh: string | null) {
    const lewat = this.kini - s.p.mula > s.p.setelan.lewatMinit * 60_000;
    const baris: BarisKehadiran = {
      penggunaId,
      status: lewat ? "lewat" : "hadir",
      pada: this.kini,
      dijangka: s.p.jangkaanIds.includes(penggunaId),
      manual: ditandaOleh !== null,
      ditandaOleh,
    };
    s.baris.push(baris);
    return { jenis: "ok" as const, pada: baris.pada, status: baris.status, dijangka: baris.dijangka };
  }

  async daftar(p: { sesiId: string; aktorId: string; kod: string }): Promise<HasilDaftar> {
    if (!this.anggota.has(p.aktorId)) return { jenis: "bukanAhli" };
    const s = this.sesi.get(p.sesiId);
    if (!s) return { jenis: "tidakDijumpai" };
    const keadaan = this.periksa(s);
    if (keadaan === "tutup") return { jenis: "sesiDitutup" };
    if (keadaan === "belum") return { jenis: "belumMula" };

    const ada = s.baris.find((b) => b.penggunaId === p.aktorId);
    if (ada && this.rosak !== "duaBaris") return { jenis: "sudahHadir", pada: ada.pada };

    const catatan = s.salah.get(p.aktorId) ?? { bil: 0, hingga: null };
    if (catatan.hingga !== null && catatan.hingga > this.kini) {
      return { jenis: "terkunci", saat: Math.ceil((catatan.hingga - this.kini) / 1000) };
    }
    if (catatan.hingga !== null) Object.assign(catatan, { bil: 0, hingga: null });

    let padan = false;
    if (new RegExp(`^\\d{${s.p.setelan.panjangKod}}$`).test(p.kod)) {
      const semasa = this.mulaTetingkap(s);
      this.kodSemasa(s);
      const dahulu = this.rosak === "kodLama" ? 2 : s.p.setelan.grace;
      const terawal = semasa - dahulu * this.putaran(s);
      padan = [...s.kod].some(([mula, kod]) => mula >= terawal && mula <= semasa && kod === p.kod);
    }
    if (!padan) {
      catatan.bil += 1;
      if (catatan.bil >= s.p.setelan.hadSalah) catatan.hingga = this.kini + s.p.setelan.saatKunci * 1000;
      s.salah.set(p.aktorId, catatan);
      return { jenis: "kodSalah" };
    }
    s.salah.delete(p.aktorId);
    return this.tambah(s, p.aktorId, null);
  }

  async tutup(p: { sesiId: string; aktorId: string }): Promise<HasilTutup> {
    if (!this.anggota.has(p.aktorId)) return { jenis: "bukanAhli" };
    const s = this.sesi.get(p.sesiId);
    if (!s) return { jenis: "tidakDijumpai" };
    if (this.periksa(s) === "tutup") return { jenis: "sesiDitutup" };
    s.tamat = Math.max(this.kini, s.p.mula);
    s.kod.clear();
    return { jenis: "ok" };
  }

  async tandaManual(p: { sesiId: string; aktorId: string; sasaranId: string }): Promise<HasilTanda> {
    const s = this.sesi.get(p.sesiId);
    if (!s) return { jenis: "tidakDijumpai" };
    const keadaan = this.periksa(s);
    if (keadaan === "belum") return { jenis: "belumMula" };
    if (s.tamat !== null && this.kini > s.tamat + s.p.setelan.hariTandaManual * HARI) return { jenis: "sudahLepas" };
    if (!this.anggota.has(p.sasaranId)) return { jenis: "bukanAhli" };
    const ada = s.baris.find((b) => b.penggunaId === p.sasaranId);
    if (ada) return { jenis: "sudahHadir", pada: ada.pada };
    return this.tambah(s, p.sasaranId, p.aktorId);
  }
}
