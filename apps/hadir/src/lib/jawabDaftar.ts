// The logic of the check-in server action (R7, R8, R14), kept apart from the "use server" file so it can be tested
// without Next. The session, the organisation and the clock come from the server; the client names only the slug and the
// sesi id. The typed kod goes to `daftarMasuk` and nowhere else: it is not echoed, logged, audited or put in a state.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { adalahRalatSibuk, isLokaliti, lokalitiLalai, slugSah } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import { formatPada, type KeadaanDaftar, petakanHasil } from "@/domain/borangKod";
import { daftarMasuk } from "@/servis/daftarMasuk";
import { hadTetapanHadir } from "@/tetapan/skema";

export interface BahanDaftar {
  muatKonteks: (slug: string) => Promise<KonteksOrg>;
  dapatDb: () => Promise<Db>;
  /** The server clock, read once per call. */
  sekarang: () => number;
}

/** One more than the longest kod the settings allow: anything longer is a wrong kod anyway, and it is not passed on whole. */
const PANJANG_TERIMA = hadTetapanHadir.panjangKod.maks + 1;

export async function jawabDaftar(
  bahan: BahanDaftar,
  slug: unknown,
  locale: unknown,
  sesiId: unknown,
  kod: unknown,
): Promise<KeadaanDaftar> {
  const sekarang = bahan.sekarang();
  if (typeof slug !== "string" || !slugSah(slug) || typeof sesiId !== "string" || sesiId === "") {
    return { jenis: "tidakTersedia" };
  }
  try {
    const konteks = await bahan.muatKonteks(slug);
    if (konteks.jenis !== "ok") return { jenis: "tidakTersedia" };
    const bahasa = isLokaliti(locale) ? locale : lokalitiLalai;
    const hasil = await daftarMasuk(await bahan.dapatDb(), {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      sesiId,
      kod: typeof kod === "string" ? kod.slice(0, PANJANG_TERIMA) : "",
      sekarang,
    });
    return petakanHasil(hasil, (ms) => formatPada(ms, bahasa, konteks.tetapan.zonMasa));
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return { jenis: "tidakTersedia" };
    if (adalahRalatSibuk(ralat)) return { jenis: "sibuk" };
    // Only the error's name: a database error's text can carry bound values.
    console.error("hadir daftar: ralat tidak dijangka", ralat instanceof Error ? ralat.name : typeof ralat);
    return { jenis: "gagalUmum" };
  }
}
