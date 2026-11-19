// Projector payload (R6, R9): the only exit of the kod. The route of the projector page returns this as JSON with
// `Cache-Control: no-store`. This service is a write path (it can create a code and it runs the lazy close), so it takes
// `sekarang` as a parameter and decides every state from it. The kod is never written to audit, logs or errors.

import { type Gagal, gagal } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { kiraKehadiran } from "../domain/kiraan";
import type { Acak } from "../domain/kod";
import { binaDenyut, type DenyutAsas } from "../domain/paparan";
import { pastikanPemilik, pastikanSebahagian } from "./akses";
import { bacaKod, type DbBaca, pastikanKod } from "./kod";
import { type RekodSesi, sudahLuput, tutupLuputSatu } from "./sesiTutup";
import { bacaTetapanHadir } from "./tetapan";

/** The live count of the projector: x of y expected are marked, plus the extras. No names. */
export interface KiraanDenyut {
  x: number;
  y: number;
  tambahan: number;
}

type AsasDibuka = Extract<DenyutAsas, { keadaan: "dibuka" }>;
type AsasDitutup = Extract<DenyutAsas, { keadaan: "ditutup" }>;

/** Open: the kod of the current window, the time left in it and the polling interval. */
export type DenyutDibuka = Omit<AsasDibuka, "adaKod"> & { kod: string; kiraan: KiraanDenyut };
/** Closed (`manual`, `tamat`) or not started (`belumMula`): the final count and no `kod` field at all. */
export type DenyutDitutup = AsasDitutup & { kiraan: KiraanDenyut };
export type Denyut = DenyutDibuka | DenyutDitutup;

export interface ParamDenyut {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
  /** Test seam for the random source; defaults to `node:crypto`. */
  acak?: Acak;
}

export type HasilDenyut = { ok: true; denyut: Denyut } | Gagal;

async function cariSesi(db: DbBaca, organisasiId: string, sesiId: string): Promise<RekodSesi | undefined> {
  const [sesi] = await db
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.id, sesiId), eq(sesiHadir.organisasi_id, organisasiId)))
    .limit(1);
  return sesi;
}

async function bacaKiraan(db: DbBaca, sesi: Pick<RekodSesi, "id" | "organisasi_id">): Promise<KiraanDenyut> {
  const ids = await db
    .select({ id: jangkaan.pengguna_id })
    .from(jangkaan)
    .where(and(eq(jangkaan.sesi_id, sesi.id), eq(jangkaan.organisasi_id, sesi.organisasi_id)));
  const baris = await db
    .select({ penggunaId: kehadiran.pengguna_id, status: kehadiran.status })
    .from(kehadiran)
    .where(and(eq(kehadiran.sesi_id, sesi.id), eq(kehadiran.organisasi_id, sesi.organisasi_id)));
  const k = kiraKehadiran(
    ids.map((r) => r.id),
    baris,
  );
  return { x: k.x, y: k.y, tambahan: k.tambahan };
}

/** The payload of an open window, with the kod added. Narrowing helper: drops the `adaKod` marker of the domain type. */
function denganKod(asas: AsasDibuka, kod: string, kiraan: KiraanDenyut): DenyutDibuka {
  return {
    keadaan: "dibuka",
    tetingkap: asas.tetingkap,
    bakiMs: asas.bakiMs,
    saatDenyut: asas.saatDenyut,
    kod,
    kiraan,
  };
}

/**
 * Payload of the projector endpoint for one sesi at `sekarang`.
 *
 * - Needs `paparKod` (R10): pentadbir for any sesi, staf only for a sesi they opened, pengguna never. A role with no right
 *   is refused with `RalatAkses` before any sesi is read; the owner check follows once the sesi of THIS organisation is
 *   found (an unknown or other-organisation id still gives `tidakDijumpai`). No kod is created or read on a refusal.
 * - Unknown id and another organisation's id both give `ralat.hadir.tidakDijumpai`.
 * - `saat_putaran` comes from the SESI snapshot; `saatDenyut` is read here from the organisation settings (it is not
 *   copied onto the sesi, R3), so a caller cannot shorten or lengthen the polling interval of a projector.
 * - Open: layer 1 (plain SELECT) answers when the window already has a kod; a miss opens a write transaction, re-reads
 *   the sesi, recomputes the state with the same `sekarang` and only then creates the kod (`pastikanKod`).
 * - Not started: no code, no write. Closed: the final count and no kod. Expired but still stored `dibuka`: closed lazily
 *   (`tutupLuputSatu`, `tamat = mula + panjang`, codes erased) in one write transaction, then the closed payload.
 */
export async function bacaDenyut(db: Db, p: ParamDenyut): Promise<HasilDenyut> {
  const peranan = await pastikanSebahagian(db, p.organisasiId, p.aktorId, "paparKod");

  const sesi = await cariSesi(db, p.organisasiId, p.sesiId);
  if (sesi === undefined) return gagal("ralat.hadir.tidakDijumpai");
  pastikanPemilik(peranan, p.aktorId, "paparKod", sesi);
  const { saatDenyut } = await bacaTetapanHadir(db, p.organisasiId);

  if (sudahLuput(sesi, p.sekarang)) return tutupDanLapor(db, sesi);

  const asas = binaDenyut(
    { status: sesi.status, mula: sesi.mula, panjangMinit: sesi.panjang_minit },
    { saatPutaran: sesi.saat_putaran, saatDenyut },
    p.sekarang,
  );
  if (asas.keadaan === "ditutup") {
    return { ok: true, denyut: { ...asas, kiraan: await bacaKiraan(db, sesi) } };
  }

  // Layer 1: a plain read, no write lock.
  const ada = await bacaKod(db, sesi, asas.tetingkap);
  if (ada !== null) return { ok: true, denyut: denganKod(asas, ada, await bacaKiraan(db, sesi)) };

  // Layer 2: the write transaction reads the sesi again before anything is drawn.
  return db.transaction(async (tx): Promise<HasilDenyut> => {
    const baharu = await cariSesi(tx, p.organisasiId, p.sesiId);
    if (baharu === undefined) return gagal("ralat.hadir.tidakDijumpai");
    const lagi = binaDenyut(
      { status: baharu.status, mula: baharu.mula, panjangMinit: baharu.panjang_minit },
      { saatPutaran: baharu.saat_putaran, saatDenyut },
      p.sekarang,
    );
    // Closed meanwhile (a manual close committed first): no code is created.
    if (lagi.keadaan === "ditutup") return { ok: true, denyut: { ...lagi, kiraan: await bacaKiraan(tx, baharu) } };
    const kod = await pastikanKod(tx, baharu, lagi.tetingkap, p.acak, p.sekarang);
    return { ok: true, denyut: denganKod(lagi, kod, await bacaKiraan(tx, baharu)) };
  });
}

/** Lazy close of an expired sesi, then its closed payload. The reason is `tamat` for the request that closed it. */
async function tutupDanLapor(db: Db, sesi: RekodSesi): Promise<HasilDenyut> {
  return db.transaction(async (tx): Promise<HasilDenyut> => {
    await tutupLuputSatu(tx, sesi);
    return {
      ok: true,
      denyut: { keadaan: "ditutup", sebab: "tamat", kiraan: await bacaKiraan(tx, sesi) },
    };
  });
}
