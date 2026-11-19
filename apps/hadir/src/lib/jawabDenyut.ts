// Answer of the projector polling endpoint (R6, R9, R14): the one HTTP exit of the kod. The route file is a thin shell
// around this function, so the status codes and headers can be tested without Next.
//
// - Not signed in: 401. Signed in but not a member: 403. Unknown organisation, unknown sesi and another organisation's
//   sesi: 404, all with the same body (the sesi case cannot be told apart).
// - Every response, success or error, carries `Cache-Control: no-store`.
// - The kod appears only in the body of a 200. An unexpected error returns a generic 500 and logs only the error's name:
//   a database error message can carry bound values, so its text is never written anywhere.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { adalahRalatSibuk } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import { bacaDenyut } from "@/servis/denyut";

export type KunciRalatDenyut = "belumMasuk" | "tiadaAkses" | "tidakDijumpai" | "sibuk" | "gagal";

const KEPALA = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } as const;

/** JSON response with the no-store header. */
export function balasJson(badan: unknown, status: number): Response {
  return Response.json(badan, { status, headers: KEPALA });
}

const balasRalat = (status: number, ralat: KunciRalatDenyut): Response => balasJson({ ralat }, status);

export interface BahanDenyut {
  muatKonteks: (slug: string) => Promise<KonteksOrg>;
  dapatDb: () => Promise<Db>;
  /** The server clock, read once per request. */
  sekarang: () => number;
}

export async function jawabDenyut(bahan: BahanDenyut, slug: string, sesiId: string): Promise<Response> {
  try {
    const sekarang = bahan.sekarang();
    const konteks = await bahan.muatKonteks(slug);
    if (konteks.jenis === "belum-masuk") return balasRalat(401, "belumMasuk");
    if (konteks.jenis === "tiada-org") return balasRalat(404, "tidakDijumpai");
    if (konteks.jenis === "tiada-akses") return balasRalat(403, "tiadaAkses");

    const hasil = await bacaDenyut(await bahan.dapatDb(), {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      sesiId,
      sekarang,
    });
    if (!hasil.ok) return balasRalat(404, "tidakDijumpai");
    return balasJson(hasil.denyut, 200);
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return balasRalat(403, "tiadaAkses");
    if (adalahRalatSibuk(ralat)) return balasRalat(503, "sibuk");
    console.error("hadir denyut: ralat tidak dijangka", ralat instanceof Error ? ralat.name : typeof ralat);
    return balasRalat(500, "gagal");
  }
}
