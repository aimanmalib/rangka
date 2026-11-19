// Helpers shared by the tests of the manual mark and the attendance list (`kehadiran*.test.ts`). Tests only. Invented data only.
// The window after close is chosen here (`HARI_TANDA`) and written to the settings row; no test asserts a default.

import type { Db } from "@rangka/teras/pelayan";
import { skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { batalManual, type ParamManual, tandaManual } from "../servis/kehadiran";
import { bacaTetapanHadir } from "../servis/tetapan";
import { sesiDaftar, setelanDaftar } from "./bantuDaftar";
import { orangBaru } from "./bantuProperti";
import { type DuaOrganisasi, type OrganisasiContoh, tetapanHadirContoh, tulisTetapanHadirMentah } from "./fixture";

export const HARI_MS = 86_400_000;
/** Days after close that a manual mark is still allowed, for these tests (inside the config bounds). */
export const HARI_TANDA = 2;

/** Set `hariTandaManual` of an organisation and prove the service reads the same value back. */
export async function tetapkanHari(db: Db, orgId: string, hari: number): Promise<void> {
  await tulisTetapanHadirMentah(
    db,
    orgId,
    tetapanHadirContoh({ hariTandaManual: hari }) as unknown as Record<string, unknown>,
  );
  if ((await bacaTetapanHadir(db, orgId)).hariTandaManual !== hari) {
    throw new Error("tetapkanHari: the value was not read back (outside the config bounds?)");
  }
}

export async function namakan(db: Db, id: string, nama: string): Promise<void> {
  await db.update(skema.pengguna).set({ name: nama }).where(eq(skema.pengguna.id, id));
}

/** One more staf in organisation A, who did not open the sesi. */
export async function stafLain(db: Db, d: DuaOrganisasi): Promise<string> {
  return orangBaru(db, d.a.id, "staf-lain", "staf");
}

export function tanda(
  db: Db,
  o: OrganisasiContoh,
  p: Omit<ParamManual, "organisasiId" | "sesiId"> & { sesiId?: string },
) {
  return tandaManual(db, { organisasiId: o.id, sesiId: "s1", ...p });
}

export function batal(
  db: Db,
  o: OrganisasiContoh,
  p: Omit<ParamManual, "organisasiId" | "sesiId"> & { sesiId?: string },
) {
  return batalManual(db, { organisasiId: o.id, sesiId: "s1", ...p });
}

/** Sesi `s1` of organisation A, opened by its staf at `T`, expecting `jangkaan`; settings use `HARI_TANDA`. */
export async function sesiManual(
  db: Db,
  o: OrganisasiContoh,
  p: { jangkaan?: string[]; tamat?: number; mula?: number } = {},
) {
  await tetapkanHari(db, o.id, HARI_TANDA);
  return sesiDaftar(db, o, { setelan: setelanDaftar(), ...p });
}
