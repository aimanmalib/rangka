// Fixtures for Hadir tests: organisations, users with roles, settings rows and sesi rows. Invented data only.
// Settings start from the loaded defaults and a test overrides what it needs, so no test hard-codes a limit.
// The sesi helpers write rows directly (with the copied settings), for tests that need a sesi before `bukaSesi` exists.

import type { Peranan } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPengguna, buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { jangkaan, sesiHadir, tetapanHadir } from "../db/skema";
import { type TetapanHadir, tetapanHadirLalai } from "../tetapan/skema";

export { buatOrganisasi, buatPengguna, buatPenggunaDanAhli };

const ASAS = new Date(Date.UTC(2030, 0, 1));

/** Hadir settings: the loaded defaults with `ganti` applied. Returns a fresh object. */
export function tetapanHadirContoh(ganti: Partial<TetapanHadir> = {}): TetapanHadir {
  return { ...structuredClone(tetapanHadirLalai), ...ganti };
}

/** Write a Hadir settings row, valid or raw (to test the fallback to defaults). */
export async function tulisTetapanHadirMentah(
  db: Db,
  organisasiId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await db
    .insert(tetapanHadir)
    .values({ organisasi_id: organisasiId, data, dikemas_kini_pada: ASAS.getTime() })
    .onConflictDoUpdate({ target: tetapanHadir.organisasi_id, set: { data } });
}

export interface PenggunaContoh {
  id: string;
  peranan: Peranan;
}

export interface OrganisasiContoh {
  id: string;
  slug: string;
  pentadbir: string;
  staf: string;
  /** Two ordinary members. */
  pengguna: [string, string];
}

export interface DuaOrganisasi {
  a: OrganisasiContoh;
  b: OrganisasiContoh;
  /** A user who is a member of neither organisation. */
  luar: string;
}

async function sediakan(db: Db, id: string): Promise<OrganisasiContoh> {
  const o: OrganisasiContoh = {
    id,
    slug: `slug-${id}`,
    pentadbir: `pentadbir-${id}`,
    staf: `staf-${id}`,
    pengguna: [`pengguna-1-${id}`, `pengguna-2-${id}`],
  };
  await buatOrganisasi(db, id, o.slug);
  await buatPenggunaDanAhli(db, id, o.pentadbir, "pentadbir");
  await buatPenggunaDanAhli(db, id, o.staf, "staf");
  await buatPenggunaDanAhli(db, id, o.pengguna[0], "pengguna");
  await buatPenggunaDanAhli(db, id, o.pengguna[1], "pengguna");
  return o;
}

/** Organisations `org-a` and `org-b`, each with a pentadbir, a staf and two pengguna, and one user in neither. */
export async function sediakanDuaOrganisasi(db: Db): Promise<DuaOrganisasi> {
  const a = await sediakan(db, "org-a");
  const b = await sediakan(db, "org-b");
  await buatPengguna(db, "pengguna-luar");
  return { a, b, luar: "pengguna-luar" };
}

export type BarisSesi = typeof sesiHadir.$inferSelect;

export interface ParamSesi {
  id: string;
  organisasiId: string;
  pembukaId: string;
  mula: number;
  /** Expected list: user ids. Empty is allowed (R5). */
  jangkaan?: string[];
  /** Copied onto the row as `bukaSesi` would. Defaults to `tetapanHadirContoh()`. */
  setelan?: TetapanHadir;
  tajuk?: string;
  /** A `kunci` of `setelan.jenisSesi`. Defaults to the first type. */
  jenis?: string;
  /** Planned length. Defaults to `setelan.panjangSesiMinit`. */
  panjangMinit?: number;
  /** Closed at this instant (must be `>= mula`). Omit for an open sesi. */
  tamat?: number;
}

/** Insert a sesi row and its expected-list rows, with the six settings copied onto it. */
export async function masukkanSesi(db: Db, p: ParamSesi): Promise<BarisSesi> {
  const setelan = p.setelan ?? tetapanHadirContoh();
  const jenis = p.jenis ?? setelan.jenisSesi[0]?.kunci;
  if (jenis === undefined) throw new Error("masukkanSesi: settings have no sesi type");
  const nilai: typeof sesiHadir.$inferInsert = {
    id: p.id,
    organisasi_id: p.organisasiId,
    tajuk: p.tajuk ?? `Sesi ${p.id}`,
    jenis,
    pembuka_id: p.pembukaId,
    mula: p.mula,
    panjang_minit: p.panjangMinit ?? setelan.panjangSesiMinit,
    status: p.tamat === undefined ? "dibuka" : "ditutup",
    tamat: p.tamat ?? null,
    panjang_kod: setelan.panjangKod,
    saat_putaran: setelan.saatPutaran,
    grace: setelan.grace,
    had_salah: setelan.hadSalah,
    saat_kunci: setelan.saatKunci,
    lewat_minit: setelan.lewatMinit,
  };
  const [baris] = await db.insert(sesiHadir).values(nilai).returning();
  if (!baris) throw new Error("masukkanSesi: insert returned no row");
  const ids = p.jangkaan ?? [];
  if (ids.length > 0) {
    await db
      .insert(jangkaan)
      .values(ids.map((penggunaId) => ({ sesi_id: p.id, pengguna_id: penggunaId, organisasi_id: p.organisasiId })));
  }
  return baris;
}
