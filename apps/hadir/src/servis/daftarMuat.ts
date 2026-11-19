// What the check-in page needs to know about a sesi and the signed-in member (R7, R14). Read only; no kod is read.
// An unknown id, another organisation's id and a closed sesi give the SAME answer, so the page cannot tell them apart.
// A sesi that is open but not yet started is available: the form answers `belumMula` itself. A non-member gets the same
// "not available" answer and no data (the layout shows them the refusal panel before this runs).

import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { kehadiran } from "../db/skema";
import { bacaSesi } from "./sesiBaca";

export interface ParamMuatDaftar {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
}

export interface RingkasSesiDaftar {
  id: string;
  tajuk: string;
  jenis: string;
  mula: number;
  panjangKod: number;
}

export type HasilMuatDaftar =
  | { jenis: "tidakTersedia" }
  | {
      jenis: "sedia";
      sesi: RingkasSesiDaftar;
      /** The person's own first check-in instant, when they already have one. */
      sudahPada: number | null;
    };

export async function muatDaftar(db: Db, p: ParamMuatDaftar): Promise<HasilMuatDaftar> {
  let hasil: Awaited<ReturnType<typeof bacaSesi>>;
  try {
    hasil = await bacaSesi(db, p);
  } catch (e) {
    if (e instanceof RalatAkses) return { jenis: "tidakTersedia" };
    throw e;
  }
  if (!hasil.ok) return { jenis: "tidakTersedia" };
  const { sesi } = hasil;
  if (sesi.keadaan.jenis === "ditutup" && sesi.keadaan.sebab !== "belumMula") return { jenis: "tidakTersedia" };

  const [saya] = await db
    .select({ pada: kehadiran.pada })
    .from(kehadiran)
    .where(
      and(
        eq(kehadiran.sesi_id, sesi.id),
        eq(kehadiran.organisasi_id, p.organisasiId),
        eq(kehadiran.pengguna_id, p.aktorId),
      ),
    )
    .limit(1);
  return {
    jenis: "sedia",
    sesi: { id: sesi.id, tajuk: sesi.tajuk, jenis: sesi.jenis, mula: sesi.mula, panjangKod: sesi.panjang_kod },
    sudahPada: saya?.pada ?? null,
  };
}
