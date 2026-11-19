// `PelaksanaHadir` over the REAL services on a real test database (`dbUjianHadir`): the implementation the model-based
// runner (`servis.ts`) was built for. One organisation, its members and one user outside it are created by `sediakanPelaksanaDb`.
// - `buka`: the given settings are written to `tetapan_hadir` first, read back through `bacaTetapanHadir` (which parses against the
//   config bounds and would fall back to defaults silently), then `bukaSesi` copies them. A mismatch throws, so a test never
//   compares against numbers the service did not use. Use `arbSetelanDb` for settings.
// - `daftar` / `tutup`: `daftarMasuk` / `tutupSesi`; each `Gagal` key and `RalatAkses` is mapped to the runner's outcome names.
// - `tunjukKod`: `bacaDenyut` as the opener (creates the code of the current window). `kodTersimpan`, `senaraiKehadiran`: selects.
// - `tandaManual`: `tandaManual` as the opener (the model's marker); its four refusals map to the runner's names. The
//   `hariTandaManual` it reads comes from the settings row `buka` wrote, so the model and the service share one value.
// - The clock is `sekarang`, passed to every call. The random source is the one given at construction.

import type { Gagal } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPengguna, buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { and, eq } from "drizzle-orm";
import { kehadiran, kodTetingkap } from "../db/skema";
import type { Acak } from "../domain/kod";
import { daftarMasuk } from "../servis/daftarMasuk";
import { bacaDenyut } from "../servis/denyut";
import { tandaManual } from "../servis/kehadiran";
import { bukaSesi, tutupSesi } from "../servis/sesi";
import { bacaTetapanHadir } from "../servis/tetapan";
import { tulisTetapanHadirMentah } from "./fixture";
import type {
  BarisKehadiran,
  HasilDaftar,
  HasilTanda,
  HasilTutup,
  KodTersimpan,
  ParamBuka,
  PelaksanaHadir,
} from "./jenis";
import type { Ahli } from "./penjana";

/** A form limit chosen here: long enough for the generated titles. Not a Hadir setting. */
const PANJANG_TAJUK_MAKS = 100;

const kunciSalin = [
  "panjangKod",
  "saatPutaran",
  "grace",
  "hadSalah",
  "saatKunci",
  "lewatMinit",
  "panjangSesiMinit",
  "hariTandaManual",
] as const;

function peta(gagal: Gagal): HasilDaftar {
  switch (gagal.ralat) {
    case "ralat.hadir.tidakDijumpai":
      return { jenis: "tidakDijumpai" };
    case "ralat.hadir.sesiDitutup":
      return { jenis: "sesiDitutup" };
    case "ralat.hadir.belumMula":
      return { jenis: "belumMula" };
    case "ralat.hadir.kodSalah":
      return { jenis: "kodSalah" };
    case "ralat.hadir.terkunci":
      return { jenis: "terkunci", saat: Number(gagal.param?.saat) };
    default:
      throw new Error(`pelaksanaDb: unexpected refusal ${gagal.ralat}`);
  }
}

/** The refusals of a close: `tutupSesi` answers only these. */
function petaTutup(gagal: Gagal): HasilTutup {
  const h = peta(gagal);
  if (h.jenis === "tidakDijumpai" || h.jenis === "sesiDitutup") return h;
  throw new Error(`pelaksanaDb: unexpected refusal of a close: ${gagal.ralat}`);
}

export class PelaksanaDb implements PelaksanaHadir {
  private kini = 0;

  constructor(
    readonly db: Db,
    readonly organisasiId: string,
    private readonly acak: Acak,
  ) {}

  async majuMasa(sekarang: number): Promise<void> {
    this.kini = sekarang;
  }

  async buka(p: ParamBuka): Promise<void> {
    await tulisTetapanHadirMentah(this.db, this.organisasiId, p.setelan as unknown as Record<string, unknown>);
    const dibaca = await bacaTetapanHadir(this.db, this.organisasiId);
    for (const k of kunciSalin) {
      if (dibaca[k] !== p.setelan[k]) {
        throw new Error(`pelaksanaDb: setting ${k} was not read back (outside the config bounds?): use arbSetelanDb`);
      }
    }
    const jenis = p.setelan.jenisSesi[0]?.kunci;
    if (jenis === undefined) throw new Error("pelaksanaDb: settings have no sesi type");
    const hasil = await bukaSesi(this.db, {
      organisasiId: this.organisasiId,
      aktorId: p.pembukaId,
      tajuk: `Sesi ${p.id}`,
      jenis,
      panjangMinit: p.panjangMinit,
      jangkaan: { pengguna: p.jangkaanIds },
      sekarang: p.mula,
      panjangTajukMaks: PANJANG_TAJUK_MAKS,
      hadPanjangSesi: { min: 1, maks: Math.max(1, p.panjangMinit) },
      id: p.id,
    });
    if (!hasil.ok) throw new Error(`pelaksanaDb: bukaSesi refused: ${hasil.ralat}`);
  }

  async tutup(p: { sesiId: string; aktorId: string }): Promise<HasilTutup> {
    try {
      const hasil = await tutupSesi(this.db, {
        organisasiId: this.organisasiId,
        aktorId: p.aktorId,
        sesiId: p.sesiId,
        sekarang: this.kini,
      });
      return hasil.ok ? { jenis: "ok" } : petaTutup(hasil);
    } catch (e) {
      if (e instanceof RalatAkses) return { jenis: "bukanAhli" };
      throw e;
    }
  }

  async daftar(p: { sesiId: string; aktorId: string; kod: string }): Promise<HasilDaftar> {
    try {
      const hasil = await daftarMasuk(this.db, {
        organisasiId: this.organisasiId,
        aktorId: p.aktorId,
        sesiId: p.sesiId,
        kod: p.kod,
        sekarang: this.kini,
        acak: this.acak,
      });
      if (!hasil.ok) return peta(hasil);
      if (hasil.sudahHadir) return { jenis: "sudahHadir", pada: hasil.pada };
      return { jenis: "ok", pada: hasil.pada, status: hasil.status, dijangka: hasil.dijangka };
    } catch (e) {
      if (e instanceof RalatAkses) return { jenis: "bukanAhli" };
      throw e;
    }
  }

  /** `tandaManual` as the opener. A `RalatAkses` is not mapped: the opener may always mark, so a throw is a real failure. */
  async tandaManual(p: { sesiId: string; aktorId: string; sasaranId: string }): Promise<HasilTanda> {
    const hasil = await tandaManual(this.db, {
      organisasiId: this.organisasiId,
      aktorId: p.aktorId,
      sesiId: p.sesiId,
      penggunaId: p.sasaranId,
      sekarang: this.kini,
    });
    if (hasil.ok) {
      return hasil.sudahHadir
        ? { jenis: "sudahHadir", pada: hasil.pada }
        : { jenis: "ok", pada: hasil.pada, status: hasil.status, dijangka: hasil.dijangka };
    }
    switch (hasil.ralat) {
      case "ralat.hadir.tidakDijumpai":
        return { jenis: "tidakDijumpai" };
      case "ralat.hadir.belumMula":
        return { jenis: "belumMula" };
      case "ralat.hadir.manual.sudahLepas":
        return { jenis: "sudahLepas" };
      case "ralat.hadir.manual.bukanAhli":
        return { jenis: "bukanAhli" };
      default:
        throw new Error(`pelaksanaDb: unexpected refusal of a manual mark: ${hasil.ralat}`);
    }
  }

  async senaraiKehadiran(sesiId: string): Promise<BarisKehadiran[]> {
    const baris = await this.db
      .select()
      .from(kehadiran)
      .where(and(eq(kehadiran.sesi_id, sesiId), eq(kehadiran.organisasi_id, this.organisasiId)))
      .orderBy(kehadiran.pengguna_id);
    return baris.map((b) => ({
      penggunaId: b.pengguna_id,
      status: b.status,
      pada: b.pada,
      dijangka: b.dijangka,
      manual: b.manual,
      ditandaOleh: b.ditanda_oleh,
    }));
  }

  async kodTersimpan(sesiId: string): Promise<KodTersimpan[]> {
    const baris = await this.db
      .select({ tetingkap: kodTetingkap.tetingkap, kod: kodTetingkap.kod })
      .from(kodTetingkap)
      .where(and(eq(kodTetingkap.sesi_id, sesiId), eq(kodTetingkap.organisasi_id, this.organisasiId)))
      .orderBy(kodTetingkap.tetingkap);
    return baris;
  }

  /** The projector payload as the opener of the sesi; `null` unless the sesi is open. The opener is the first member. */
  async tunjukKod(sesiId: string): Promise<string | null> {
    const hasil = await bacaDenyut(this.db, {
      organisasiId: this.organisasiId,
      aktorId: this.pembukaId,
      sesiId,
      sekarang: this.kini,
      acak: this.acak,
    });
    if (!hasil.ok) return null;
    return hasil.denyut.keadaan === "dibuka" ? hasil.denyut.kod : null;
  }

  /** Set by `sediakanPelaksanaDb`: the member who shows the projector page. */
  pembukaId = "";
}

export interface PilihanPelaksanaDb {
  orang: readonly Ahli[];
  orangLuarId: string;
  acak: Acak;
  /** Default `org-ujian`. */
  organisasiId?: string;
}

/** The organisation, its members (roles as given), one user outside it, and the implementation over `db`. */
export async function sediakanPelaksanaDb(db: Db, p: PilihanPelaksanaDb): Promise<PelaksanaDb> {
  const organisasiId = p.organisasiId ?? "org-ujian";
  await buatOrganisasi(db, organisasiId);
  for (const o of p.orang) await buatPenggunaDanAhli(db, organisasiId, o.id, o.peranan);
  await buatPengguna(db, p.orangLuarId);
  const pelaksana = new PelaksanaDb(db, organisasiId, p.acak);
  pelaksana.pembukaId = p.orang[0]?.id ?? "";
  return pelaksana;
}
