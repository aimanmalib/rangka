// Attendance list of one sesi (R5, R10): who was expected, who is marked, who came as an extra, and what the page may
// offer. READ ONLY: no lazy-close write (the effective state is computed), no code window, nothing from `kod_tetingkap`.
// Every query filters by `organisasi_id`. Needs `lihatSenarai` (pentadbir, staf); a pengguna gets `RalatAkses` before any read.

import type { Gagal } from "@rangka/teras";
import { type Db, skema } from "@rangka/teras/pelayan";
import { and, eq, inArray } from "drizzle-orm";
import { kehadiran, type StatusKehadiranDb } from "../db/skema";
import { boleh } from "../domain/izin";
import { kiraKehadiran } from "../domain/kiraan";
import { dalamTempohManual } from "../domain/manual";
import { pastikanIzin } from "./akses";
import { bacaSesi, type SesiDenganKeadaan } from "./sesiBaca";
import { bacaTetapanHadir } from "./tetapan";

export interface ParamSenaraiKehadiran {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
}

/** A person on the expected list. `tidakHadir`: not marked (`pada` null). */
export interface BarisJangkaan {
  id: string;
  nama: string;
  status: StatusKehadiranDb | "tidakHadir";
  pada: number | null;
  manual: boolean;
  ditandaOlehNama: string | null;
}

/** A marked person who is not on the expected list. */
export interface BarisTambahan {
  id: string;
  nama: string;
  status: StatusKehadiranDb;
  pada: number;
  manual: boolean;
  ditandaOlehNama: string | null;
}

export interface Calon {
  id: string;
  nama: string;
}

export type SenaraiKehadiran = {
  ok: true;
  sesi: SesiDenganKeadaan;
  dijangka: BarisJangkaan[];
  tambahan: BarisTambahan[];
  /** `hadir` is x (expected people marked, `hadir` or `lewat`), `dijangka` is y, `tambahan` the extras (R5). */
  kiraan: { hadir: number; dijangka: number; tambahan: number };
  bolehTutup: boolean;
  bolehTanda: boolean;
  bolehPaparKod: boolean;
  /** Members who are not expected and not marked, for adding an extra. Empty unless `bolehTanda`. */
  calon: Calon[];
};

export type HasilSenaraiKehadiran = SenaraiKehadiran | Gagal;

const banding = new Intl.Collator("ms").compare;
const ikutNama = (a: { nama: string; id: string }, b: { nama: string; id: string }) =>
  banding(a.nama, b.nama) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

async function muatNama(db: Pick<Db, "select">, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const baris = await db
    .select({ id: skema.pengguna.id, nama: skema.pengguna.name })
    .from(skema.pengguna)
    .where(inArray(skema.pengguna.id, [...ids]));
  return new Map(baris.map((b) => [b.id, b.nama]));
}

export async function senaraiKehadiran(db: Db, p: ParamSenaraiKehadiran): Promise<HasilSenaraiKehadiran> {
  const peranan = await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatSenarai");
  const baca = await bacaSesi(db, p);
  if (!baca.ok) return baca;
  const { sesi } = baca;

  const baris = await db
    .select()
    .from(kehadiran)
    .where(and(eq(kehadiran.sesi_id, sesi.id), eq(kehadiran.organisasi_id, p.organisasiId)));
  const ditandaPada = new Map(baris.map((b) => [b.pengguna_id, b]));

  const ids = new Set<string>([...baca.jangkaan, ...ditandaPada.keys()]);
  for (const b of baris) if (b.ditanda_oleh !== null) ids.add(b.ditanda_oleh);
  const nama = await muatNama(db, [...ids]);
  const namaDari = (id: string) => nama.get(id) ?? id;
  const penanda = (b: { ditanda_oleh: string | null } | undefined) =>
    b === undefined || b.ditanda_oleh === null ? null : namaDari(b.ditanda_oleh);

  const jangkaanSet = new Set(baca.jangkaan);
  const dijangka: BarisJangkaan[] = baca.jangkaan
    .map((id) => {
      const b = ditandaPada.get(id);
      return {
        id,
        nama: namaDari(id),
        status: b?.status ?? ("tidakHadir" as const),
        pada: b?.pada ?? null,
        manual: b?.manual ?? false,
        ditandaOlehNama: penanda(b),
      };
    })
    .sort(ikutNama);
  const tambahan: BarisTambahan[] = baris
    .filter((b) => !jangkaanSet.has(b.pengguna_id))
    .map((b) => ({
      id: b.pengguna_id,
      nama: namaDari(b.pengguna_id),
      status: b.status,
      pada: b.pada,
      manual: b.manual,
      ditandaOlehNama: penanda(b),
    }))
    .sort((a, b) => a.pada - b.pada || ikutNama(a, b));

  const k = kiraKehadiran(
    baca.jangkaan,
    baris.map((b) => ({ penggunaId: b.pengguna_id, status: b.status })),
  );

  const pemilik = sesi.pembuka_id === p.aktorId;
  const { hariTandaManual } = await bacaTetapanHadir(db, p.organisasiId);
  const tempoh = dalamTempohManual(
    { status: sesi.status, mula: sesi.mula, panjangMinit: sesi.panjang_minit, tamat: sesi.tamat },
    hariTandaManual,
    p.sekarang,
  );
  const bolehTanda = boleh(peranan, "tandaManual", { pemilik }) && tempoh === "dalam";

  let calon: Calon[] = [];
  if (bolehTanda) {
    const ahli = await db
      .select({ id: skema.pengguna.id, nama: skema.pengguna.name })
      .from(skema.ahli)
      .innerJoin(skema.pengguna, eq(skema.pengguna.id, skema.ahli.pengguna_id))
      .where(eq(skema.ahli.organisasi_id, p.organisasiId));
    calon = ahli.filter((a) => !jangkaanSet.has(a.id) && !ditandaPada.has(a.id)).sort(ikutNama);
  }

  return {
    ok: true,
    sesi,
    dijangka,
    tambahan,
    kiraan: { hadir: k.x, dijangka: k.y, tambahan: k.tambahan },
    bolehTutup: boleh(peranan, "tutupSesi", { pemilik }) && sesi.keadaan.jenis === "dibuka",
    bolehTanda,
    bolehPaparKod: boleh(peranan, "paparKod", { pemilik }),
    calon,
  };
}
