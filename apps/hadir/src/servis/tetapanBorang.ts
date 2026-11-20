// What the Hadir settings screen's server action does, without Next (R3, R12): check the role, read the form body, call
// the existing settings service, and return a result the browser can receive. Kept apart from `app/**/tindakan.ts` so it
// can be tested with a DB and no request. The caller reads the session and passes `aktorId` and `organisasiId`; nothing
// from the client decides who is acting. The role is checked before the body is read, so a role without access learns
// nothing from field errors. This file never writes settings itself: `simpanTetapanHadir` does, with its audit entry.

import { type RalatBorang, ralatDariIsu, ralatUnik } from "@rangka/teras";
import { type Db, jagaAkses } from "@rangka/teras/pelayan";
import { bacaBorangTetapanHadir, type HadBorangTetapanHadir } from "../domain/borangTetapan";
import { hadTetapanHadir, tetapanBorang } from "../konfig";
import { type HadTetapanHadir, skemaTetapanHadir, type TetapanHadir } from "../tetapan/skema";
import { pastikanIzin } from "./akses";
import { bacaTetapanHadir, simpanTetapanHadir } from "./tetapan";

/** Serialisable result. `ralat` lists field errors (`medan` `umum` is for the whole form). */
export type HasilTetapanHadirBorang = { ok: true; tetapan: TetapanHadir } | { ok: false; ralat: RalatBorang[] };

/**
 * Form-limit errors and the schema's own findings together, so every mistake shows at once. Where a limit error
 * speaks for a field, the schema's generic error for that field is left out (an empty label is `labelKosong`, not also
 * `jenis`).
 */
function gabungRalat(had: readonly RalatBorang[], calon: unknown): RalatBorang[] {
  const sah = skemaTetapanHadir.safeParse(calon);
  const lain = sah.success ? [] : ralatDariIsu(sah.error.issues);
  const medanHad = new Set(had.map((r) => r.medan));
  return ralatUnik([...had, ...lain.filter((r) => !medanHad.has(r.medan))]);
}

/**
 * Save the settings from a form body. Needs `urusTetapan` (pentadbir): anyone else gets only
 * `{ medan: "umum", kunci: "ralat.tiadaAkses" }`. A broken form limit or a schema error saves nothing. Applies to new
 * sesi only: the service touches no sesi or kehadiran. A type still used by a sesi comes back as `jenisDiguna` under
 * `jenisSesi`, with `labelMs` and `labelEn` as values (the screen picks the language with `paramRalat`).
 */
export async function simpanTetapanHadirDariBorang(
  db: Db,
  p: {
    organisasiId: string;
    aktorId: string;
    /** Untrusted body from the browser. */
    mentah: unknown;
    had: HadBorangTetapanHadir;
    sekarang: Date;
  },
): Promise<HasilTetapanHadirBorang> {
  return jagaAkses(async (): Promise<HasilTetapanHadirBorang> => {
    await pastikanIzin(db, p.organisasiId, p.aktorId, "urusTetapan");
    const { calon, ralat } = bacaBorangTetapanHadir(p.mentah, p.had);
    if (ralat.length > 0) return { ok: false, ralat: gabungRalat(ralat, calon) };
    const hasil = await simpanTetapanHadir(db, {
      organisasiId: p.organisasiId,
      aktorId: p.aktorId,
      data: calon,
      sekarang: p.sekarang,
    });
    return hasil.ok ? hasil : { ok: false, ralat: ralatUnik(hasil.ralat) };
  });
}

/** Everything the settings page needs, from one call. */
export interface TetapanUntukSkrin {
  tetapan: TetapanHadir;
  /** The allowed `[min, maks]` of each number (`tetapan.hadirHad`), for the help texts and the inputs. */
  julat: HadTetapanHadir;
  /** Form limits (`tetapan.borang`), the same ones the action checks. */
  hadBorang: HadBorangTetapanHadir;
}

/** Stored settings, bounds and form limits. Needs `urusTetapan`; throws `RalatAkses` otherwise, before any read. */
export async function bacaTetapanHadirUntukSkrin(
  db: Db,
  p: { organisasiId: string; aktorId: string },
): Promise<TetapanUntukSkrin> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "urusTetapan");
  return {
    tetapan: await bacaTetapanHadir(db, p.organisasiId),
    julat: hadTetapanHadir,
    hadBorang: {
      panjangLabelJenisMaks: tetapanBorang.panjangLabelJenisMaks,
      bilJenisMaks: tetapanBorang.bilJenisMaks,
    },
  };
}
