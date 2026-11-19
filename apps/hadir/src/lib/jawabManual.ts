// The logic of the manual-mark server actions (R7, R10), kept apart from the "use server" file so it can be tested without
// Next. The organisation and the actor come from the server session, never from the arguments; the clock is read once.
// The answer is `{ ok: true }` or `{ ok: false, kunci }` where `kunci` is a message key the client translates.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { adalahRalatSibuk, type Gagal, slugSah } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import type { HasilBatalManual, HasilTandaManual, ParamManual } from "@/servis/kehadiran";

export type HasilManual = { ok: true } | { ok: false; kunci: string };

/** Message keys of the refusals that do not come from a service result. */
export const kunciTiadaAkses = "ralat.tiadaAkses";
export const kunciSibuk = "ralat.hadir.sibuk";
export const kunciGagalUmum = "hadir.kehadiran.gagalUmum";

export interface BahanManual {
  muatKonteks: (slug: string) => Promise<KonteksOrg>;
  dapatDb: () => Promise<Db>;
  /** The server clock, read once per call. */
  sekarang: () => number;
  tanda: (db: Db, p: ParamManual) => Promise<HasilTandaManual>;
  batal: (db: Db, p: ParamManual) => Promise<HasilBatalManual>;
}

/** A service result as the action's answer. A `Gagal` keeps its own key. */
export function petakanHasilManual(hasil: { ok: true } | Gagal): HasilManual {
  return hasil.ok ? { ok: true } : { ok: false, kunci: hasil.ralat };
}

export async function jawabManual(
  bahan: BahanManual,
  jenis: "tanda" | "batal",
  slug: unknown,
  sesiId: unknown,
  penggunaId: unknown,
): Promise<HasilManual> {
  const sekarang = bahan.sekarang();
  if (
    typeof slug !== "string" ||
    !slugSah(slug) ||
    typeof sesiId !== "string" ||
    sesiId === "" ||
    typeof penggunaId !== "string" ||
    penggunaId === ""
  ) {
    return { ok: false, kunci: kunciTiadaAkses };
  }
  try {
    const konteks = await bahan.muatKonteks(slug);
    if (konteks.jenis !== "ok") return { ok: false, kunci: kunciTiadaAkses };
    const param: ParamManual = {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      sesiId,
      penggunaId,
      sekarang,
    };
    const db = await bahan.dapatDb();
    return petakanHasilManual(jenis === "tanda" ? await bahan.tanda(db, param) : await bahan.batal(db, param));
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return { ok: false, kunci: kunciTiadaAkses };
    if (adalahRalatSibuk(ralat)) return { ok: false, kunci: kunciSibuk };
    // Only the error's name: a database error's text can carry bound values.
    console.error("hadir manual: ralat tidak dijangka", ralat instanceof Error ? ralat.name : typeof ralat);
    return { ok: false, kunci: kunciGagalUmum };
  }
}
