// What the settings screen's server actions do, without Next (R2, R3, R12): read the form body, call the existing
// service, and return a result the browser can receive. Kept apart from `app/**/tindakan.ts` so it can be tested with a
// DB and no request. The caller reads the session and passes `aktorId` and `organisasiId`; nothing from the client
// decides who is acting or in which role. The role is checked before any field hint is given.

import type { Gagal } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import {
  bacaBorangSumber,
  bacaBorangTetapan,
  bacaBorangTogol,
  type HadBorangTetapan,
  type RalatBorang,
} from "../domain/borangTetapan";
import { skemaTetapanTempah, type TetapanTempah } from "../tetapan/skema";
import { pastikanIzin } from "./akses";
import { ciptaSumber, kemaskiniSumber } from "./sumber";
import { simpanTetapanTempah } from "./tetapan";

const TIADA_AKSES = "ralat.tiadaAkses";

/** Serialisable results. `ralat` lists field errors (`medan` `umum` is for the whole form). */
export type HasilTetapanBorang = { ok: true; tetapan: TetapanTempah } | { ok: false; ralat: RalatBorang[] };
export type HasilSumberBorang = { ok: true; id: string } | { ok: false; ralat: RalatBorang[] };
export type HasilTogolBorang = { ok: true; aktif: boolean } | { ok: false; ralat: RalatBorang[] };

interface ParamAsas {
  organisasiId: string;
  aktorId: string;
  /** Untrusted body from the browser. */
  mentah: unknown;
  sekarang: Date;
}

const akses = (): { ok: false; ralat: RalatBorang[] } => ({
  ok: false,
  ralat: [{ medan: "umum", kunci: TIADA_AKSES }],
});

/** The same field and key once. The schema can report one field several times. */
function tanpaUlang(ralat: readonly RalatBorang[]): RalatBorang[] {
  const dilihat = new Set<string>();
  return ralat.filter((r) => {
    const tanda = `${r.medan}|${r.kunci}|${JSON.stringify(r.nilai ?? null)}`;
    if (dilihat.has(tanda)) return false;
    dilihat.add(tanda);
    return true;
  });
}

/** The field a sumber service error belongs to. */
function medanSumber(ralat: string): string {
  if (ralat === "ralat.tempah.sumber.nama") return "nama";
  if (ralat === "ralat.tempah.sumber.jenis") return "jenis";
  if (ralat === "ralat.tempah.sumber.kapasiti") return "kapasiti";
  return "umum";
}

function dariGagal(g: Gagal): { ok: false; ralat: RalatBorang[] } {
  const ralat: RalatBorang = { medan: medanSumber(g.ralat), kunci: g.ralat };
  if (g.param !== undefined) ralat.nilai = g.param;
  return { ok: false, ralat: [ralat] };
}

/** Save the booking rules. Applies to new bookings only: the service touches no tempahan. */
export async function simpanTetapanDariBorang(
  db: Db,
  p: ParamAsas & { had: HadBorangTetapan },
): Promise<HasilTetapanBorang> {
  const { calon, ralat } = bacaBorangTetapan(p.mentah, p.had);
  try {
    if (ralat.length > 0) {
      // Not saved, because a form limit is broken. The schema still speaks, so the other mistakes show at once.
      await pastikanIzin(db, p.organisasiId, p.aktorId, "urusTetapan");
      const sah = skemaTetapanTempah.safeParse(calon);
      const lain = sah.success
        ? []
        : sah.error.issues.map((isu) => ({ medan: isu.path.join(".") || "umum", kunci: isu.message }));
      return { ok: false, ralat: tanpaUlang([...ralat, ...lain]) };
    }
    const hasil = await simpanTetapanTempah(db, {
      organisasiId: p.organisasiId,
      aktorId: p.aktorId,
      data: calon,
      sekarang: p.sekarang,
    });
    return hasil.ok ? hasil : { ok: false, ralat: tanpaUlang(hasil.ralat) };
  } catch (e) {
    if (e instanceof RalatAkses) return akses();
    throw e;
  }
}

/** Create a sumber (no id) or change one (names, type, capacity). The active flag has its own action. */
export async function simpanSumberDariBorang(db: Db, p: ParamAsas): Promise<HasilSumberBorang> {
  const baca = bacaBorangSumber(p.mentah);
  try {
    if (!baca.ok) {
      await pastikanIzin(db, p.organisasiId, p.aktorId, "urusTetapan");
      return baca;
    }
    const { id, ...isi } = baca.nilai;
    const asas = { organisasiId: p.organisasiId, aktorId: p.aktorId, ...isi, sekarang: p.sekarang };
    const hasil = id === null ? await ciptaSumber(db, asas) : await kemaskiniSumber(db, { ...asas, id });
    return hasil.ok ? { ok: true, id: hasil.sumber.id } : dariGagal(hasil);
  } catch (e) {
    if (e instanceof RalatAkses) return akses();
    throw e;
  }
}

/** Deactivate or reactivate a sumber. Its tempahan and history are kept; only new bookings are blocked. */
export async function togolSumberDariBorang(db: Db, p: ParamAsas): Promise<HasilTogolBorang> {
  const baca = bacaBorangTogol(p.mentah);
  try {
    if (!baca.ok) {
      await pastikanIzin(db, p.organisasiId, p.aktorId, "urusTetapan");
      return baca;
    }
    const hasil = await kemaskiniSumber(db, {
      organisasiId: p.organisasiId,
      aktorId: p.aktorId,
      id: baca.nilai.id,
      aktif: baca.nilai.aktif,
      sekarang: p.sekarang,
    });
    return hasil.ok ? { ok: true, aktif: hasil.sumber.aktif } : dariGagal(hasil);
  } catch (e) {
    if (e instanceof RalatAkses) return akses();
    throw e;
  }
}
