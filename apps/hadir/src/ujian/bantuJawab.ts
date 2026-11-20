// Setup shared by the tests of the check-in action (`jawabDaftar*.test.ts`). Tests only. Invented data only.
// Limits and codes come from `bantuDaftar.ts`; nothing here asserts a default of `konfig.json`.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { bacaTetapan, type Db } from "@rangka/teras/pelayan";
import type { BahanDaftar } from "../lib/jawabDaftar";
import { KOD_ACAK, sesiDaftar, taruhKod } from "./bantuDaftar";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "./fixture";

/** Two organisations, and in the first one an open sesi `s1` whose window 0 holds `KOD_ACAK`. */
export async function sediakanDaftar(db: Db): Promise<DuaOrganisasi> {
  const d = await sediakanDuaOrganisasi(db);
  const sesi = await sesiDaftar(db, d.a, { id: "s1" });
  await taruhKod(db, sesi, 0, KOD_ACAK);
  return d;
}

/** The context of a signed-in member of an organisation, as `muatKonteksOrg` would give it. */
export async function konteksAhli(db: Db, orgId: string, slug: string, penggunaId: string): Promise<KonteksOrg> {
  return {
    jenis: "ok",
    pengguna: { id: penggunaId, name: "Contoh", email: "contoh@contoh.invalid" },
    organisasi: { id: orgId, slug, nama: "Organisasi Contoh" },
    peranan: "pengguna",
    tetapan: await bacaTetapan(db, orgId),
  };
}

export const bahanDaftar = (db: Db, konteks: () => Promise<KonteksOrg>, sekarang: number): BahanDaftar => ({
  muatKonteks: konteks,
  dapatDb: async () => db,
  sekarang: () => sekarang,
});

/** What SQLite says when the file is locked, as the libsql errors of `@rangka/teras` tests are built. */
export const ralatSibuk = (): Error => Object.assign(new Error("database is locked"), { code: "SQLITE_BUSY" });

/**
 * A view of `db` whose write transaction fails busy. `sebelum`: before anything is written. `selepas`: the transaction
 * runs and COMMITS, then the busy error is thrown (the answer is lost on its way back to the caller).
 */
export function dbSibuk(db: Db, bila: "sebelum" | "selepas"): Db {
  return new Proxy(db, {
    get(sasaran, nama) {
      if (nama === "transaction") {
        return async (kerja: never, ...baki: never[]) => {
          if (bila === "sebelum") throw ralatSibuk();
          await (sasaran.transaction as (...a: unknown[]) => Promise<unknown>)(kerja, ...baki);
          throw ralatSibuk();
        };
      }
      const nilai = Reflect.get(sasaran, nama, sasaran);
      return typeof nilai === "function" ? nilai.bind(sasaran) : nilai;
    },
  });
}
