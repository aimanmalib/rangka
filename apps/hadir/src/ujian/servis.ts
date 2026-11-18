// Runner for the model-based tests of Hadir. `jalankanOperasi` applies a generated list of operations to the reference
// model (`model.ts`) and to an implementation behind `PelaksanaHadir`, step by step, and reports where they disagree.
// Tasks 10 to 12 write the `PelaksanaHadir` over the real services; `ingatan.ts` is a small in-memory one for testing the runner.

import type { TetapanHadir } from "../tetapan/skema";
import type { BarisKehadiran, HasilLangkah, PelaksanaHadir, PilihanJalan, SesiAwal } from "./jenis";
import { ModelHadir } from "./model";
import type { Ahli, MajuMasa, Operasi, PilihKod, RujukOrang } from "./penjana";

export type * from "./jenis";
export { indeksModel, ModelHadir, saatBaki } from "./model";

/** Two sesi: the first begins at `mula` and expects the default roles; the second begins one window later and expects every other person. */
export function pilihanJalan(p: {
  setelan: TetapanHadir;
  mula: number;
  orang: Ahli[];
  orangLuarId?: string;
}): PilihanJalan {
  const pembuka = p.orang[0];
  if (!pembuka) throw new Error("pilihanJalan: at least one member is needed");
  const awal = (id: string, mula: number, jangkaanIds: string[]): SesiAwal => ({
    id,
    pembukaId: pembuka.id,
    mula,
    panjangMinit: p.setelan.panjangSesiMinit,
    jangkaanIds,
  });
  return {
    setelan: p.setelan,
    mula: p.mula,
    orang: p.orang,
    orangLuarId: p.orangLuarId ?? "orang-luar",
    sesi: [
      awal(
        "sesi-1",
        p.mula,
        p.orang.filter((o) => p.setelan.peranJangkaan.includes(o.peranan)).map((o) => o.id),
      ),
      awal(
        "sesi-2",
        p.mula + p.setelan.saatPutaran * 1000,
        p.orang.filter((_, i) => i % 2 === 0).map((o) => o.id),
      ),
    ],
  };
}

export interface LangkahJalan {
  indeks: number;
  operasi: Operasi;
  /** The model's outcome. */
  dijangka: HasilLangkah;
  /** The implementation's outcome. */
  sebenar: HasilLangkah;
  sepadan: boolean;
}

export interface KeputusanJalan {
  langkah: LangkahJalan[];
  /** Differences in the final state (kehadiran rows, leftover codes of a closed sesi). Empty when they agree. */
  perbezaanAkhir: string[];
  /** Every step and the final state agree. */
  sepadan: boolean;
  model: ModelHadir;
}

const sama = (a: HasilLangkah, b: HasilLangkah): boolean => {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const kunci = Object.keys(x).sort();
  return JSON.stringify(kunci) === JSON.stringify(Object.keys(y).sort()) && kunci.every((k) => x[k] === y[k]);
};

const ringkas = (b: BarisKehadiran): string =>
  `${b.penggunaId} ${b.status} pada=${b.pada} dijangka=${b.dijangka} manual=${b.manual} oleh=${b.ditandaOleh ?? "-"}`;

/** Where the clock goes for a step. Time never moves back, so a sesi swept as expired stays expired. */
function sasaranMasa(maju: MajuMasa, sekarang: number, pilihan: PilihanJalan): number {
  const tetingkap = pilihan.setelan.saatPutaran * 1000;
  const sesi = (i: number): SesiAwal => {
    const s = pilihan.sesi[i % pilihan.sesi.length];
    if (!s) throw new Error("jalankanOperasi: no sesi");
    return s;
  };
  switch (maju.tipe) {
    case "ms":
      return sekarang + maju.ms;
    case "minit":
      return sekarang + maju.minit * 60_000;
    case "tetingkap":
      return sekarang + maju.bil * tetingkap;
    case "kePinggir": {
      const asal = sesi(0).mula;
      const tepi = sekarang < asal ? asal : asal + (Math.floor((sekarang - asal) / tetingkap) + 1) * tetingkap;
      return Math.max(sekarang, tepi + maju.ofset);
    }
    case "kePenghujung":
      return Math.max(sekarang, sesi(maju.sesi).mula + sesi(maju.sesi).panjangMinit * 60_000 + maju.ofset);
  }
}

/** Turn a symbolic code choice into the string a person types, using the codes the implementation stored. */
async function selesaiKod(
  pil: PilihKod,
  sesiId: string,
  n: number | null,
  pelaksana: PelaksanaHadir,
  panjangKod: number,
): Promise<string> {
  if (pil.tipe === "taip") return pil.nilai;
  // A code that matches no window (unless it is drawn by chance, which the model accounts for by comparing strings).
  const tiada = "0".repeat(panjangKod);
  if (pil.tipe === "semasa") return (await pelaksana.tunjukKod(sesiId)) ?? tiada;
  if (n === null) return tiada;
  const tersimpan = await pelaksana.kodTersimpan(sesiId);
  if (pil.tipe === "sebelum") return tersimpan.find((t) => t.tetingkap === n - 1)?.kod ?? tiada;
  const lama = tersimpan.filter((t) => t.tetingkap <= n - 2).sort((a, b) => b.tetingkap - a.tetingkap);
  return lama[0]?.kod ?? tiada;
}

export async function jalankanOperasi(
  ops: readonly Operasi[],
  pelaksana: PelaksanaHadir,
  pilihan: PilihanJalan,
): Promise<KeputusanJalan> {
  if (pilihan.orang.length === 0 || pilihan.sesi.length === 0) throw new Error("jalankanOperasi: no people or sesi");
  const model = new ModelHadir(pilihan);
  let sekarang = pilihan.mula;
  await pelaksana.majuMasa(sekarang);
  for (const awal of pilihan.sesi) {
    await pelaksana.buka({ ...awal, setelan: pilihan.setelan });
    model.buka(awal);
  }

  const orangId = (r: RujukOrang): string =>
    r === "luar" ? pilihan.orangLuarId : (pilihan.orang[r % pilihan.orang.length]?.id ?? pilihan.orangLuarId);
  const sesiAwal = (i: number): SesiAwal => pilihan.sesi[i % pilihan.sesi.length] as SesiAwal;

  const langkah: LangkahJalan[] = [];
  for (const [indeks, operasi] of ops.entries()) {
    let dijangka: HasilLangkah;
    let sebenar: HasilLangkah;
    if (operasi.jenis === "majuMasa") {
      sekarang = sasaranMasa(operasi.maju, sekarang, pilihan);
      await pelaksana.majuMasa(sekarang);
      dijangka = sebenar = { jenis: "masa", sekarang };
    } else {
      const { id: sesiId, pembukaId } = sesiAwal(operasi.sesi);
      if (operasi.jenis === "daftar") {
        const aktorId = orangId(operasi.orang);
        const n = model.tetingkap(sesiId, sekarang);
        const kod = await selesaiKod(operasi.kod, sesiId, n, pelaksana, pilihan.setelan.panjangKod);
        sebenar = await pelaksana.daftar({ sesiId, aktorId, kod });
        // Read after the call: the check-in itself may have created the code of the current window.
        dijangka = model.daftar(sesiId, aktorId, kod, sekarang, await pelaksana.kodTersimpan(sesiId));
      } else if (operasi.jenis === "tutup") {
        sebenar = await pelaksana.tutup({ sesiId, aktorId: pembukaId });
        dijangka = model.tutup(sesiId, pembukaId, sekarang);
      } else {
        const sasaranId = orangId(operasi.sasaran);
        sebenar = await pelaksana.tandaManual({ sesiId, aktorId: pembukaId, sasaranId });
        dijangka = model.tandaManual(sesiId, sasaranId, sekarang);
      }
    }
    langkah.push({ indeks, operasi, dijangka, sebenar, sepadan: sama(dijangka, sebenar) });
  }

  const perbezaanAkhir: string[] = [];
  for (const { id } of pilihan.sesi) {
    const sebenar = (await pelaksana.senaraiKehadiran(id)).sort(
      (a, b) => a.penggunaId.localeCompare(b.penggunaId) || a.pada - b.pada,
    );
    const baris = new Map<string, number>();
    for (const b of sebenar) baris.set(b.penggunaId, (baris.get(b.penggunaId) ?? 0) + 1);
    for (const [orang, bil] of baris) if (bil > 1) perbezaanAkhir.push(`${id}: ${bil} rows for ${orang}`);
    const a = model.kehadiran(id).map(ringkas);
    const b = sebenar.map(ringkas);
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      perbezaanAkhir.push(
        `${id}: kehadiran differs\n  model: ${a.join("; ") || "(none)"}\n  actual: ${b.join("; ") || "(none)"}`,
      );
    }
    const kod = await pelaksana.kodTersimpan(id);
    if (model.ditutup(id) && kod.length > 0) perbezaanAkhir.push(`${id}: closed but ${kod.length} stored codes remain`);
  }

  return { langkah, perbezaanAkhir, sepadan: langkah.every((l) => l.sepadan) && perbezaanAkhir.length === 0, model };
}

/** A readable report of the first disagreement, for the message of a failed assertion. Empty when all agree. */
export function huraikanPerbezaan(k: KeputusanJalan): string {
  const pertama = k.langkah.find((l) => !l.sepadan);
  const baris: string[] = [];
  if (pertama) {
    const sampai = k.langkah.slice(0, pertama.indeks + 1).map((l) => JSON.stringify(l.operasi));
    baris.push(
      `step ${pertama.indeks}: model ${JSON.stringify(pertama.dijangka)}, implementation ${JSON.stringify(pertama.sebenar)}`,
      `operations so far:\n  ${sampai.join("\n  ")}`,
    );
  }
  return [...baris, ...k.perbezaanAkhir].join("\n");
}
