// "My attendance" (R10): the kehadiran rows of the signed-in member, and the closed sesi they were expected in but never
// marked in ("tidak hadir"). READ ONLY: no lazy-close write; a sesi past its end reads as closed through the pure rule of
// `domain/keadaan`. Only the actor's own rows of THIS organisation are read. The marker of a manual mark is never selected,
// so no other person's id or name can leave this service. Needs `lihatSendiri` (every role); a non-member gets `RalatAkses`
// before anything else is read.

import type { Db } from "@rangka/teras/pelayan";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { jangkaan, kehadiran, type StatusKehadiranDb, sesiHadir } from "../db/skema";
import type { Keadaan } from "../domain/keadaan";
import { pastikanIzin } from "./akses";
import { keadaanSesi } from "./sesiTutup";

export interface ParamKehadiranSaya {
  organisasiId: string;
  aktorId: string;
  sekarang: number;
  /** At most this many rows, newest sesi first. The caller takes it from config. */
  had: number;
}

/** One row: the sesi and what happened to the actor in it. No marker, no other person. */
export interface BarisSaya {
  sesiId: string;
  tajuk: string;
  jenis: string;
  mula: number;
  keadaan: Keadaan;
  status: StatusKehadiranDb | "tidakHadir";
  /** Check-in instant; null for `tidakHadir`. */
  pada: number | null;
  /** The row was made by a staf or pentadbir by hand. */
  manual: boolean;
}

/** Totals over ALL rows of the actor in this organisation, not only the limited ones. */
export interface JumlahSaya {
  hadir: number;
  lewat: number;
  tidakHadir: number;
}

export interface HasilKehadiranSaya {
  baris: BarisSaya[];
  jumlah: JumlahSaya;
}

const terbaru = (a: BarisSaya, b: BarisSaya) =>
  b.mula - a.mula || (a.sesiId < b.sesiId ? 1 : a.sesiId > b.sesiId ? -1 : 0);

export async function kehadiranSaya(db: Db, p: ParamKehadiranSaya): Promise<HasilKehadiranSaya> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "lihatSendiri");

  // (i) The actor's own kehadiran: the newest `had` rows, and the totals by status over all of them.
  const ditanda = await db
    .select({
      sesiId: sesiHadir.id,
      tajuk: sesiHadir.tajuk,
      jenis: sesiHadir.jenis,
      mula: sesiHadir.mula,
      status: sesiHadir.status,
      panjangMinit: sesiHadir.panjang_minit,
      statusHadir: kehadiran.status,
      pada: kehadiran.pada,
      manual: kehadiran.manual,
    })
    .from(kehadiran)
    .innerJoin(
      sesiHadir,
      and(eq(sesiHadir.id, kehadiran.sesi_id), eq(sesiHadir.organisasi_id, kehadiran.organisasi_id)),
    )
    .where(and(eq(kehadiran.organisasi_id, p.organisasiId), eq(kehadiran.pengguna_id, p.aktorId)))
    .orderBy(desc(sesiHadir.mula), desc(sesiHadir.id))
    .limit(p.had);
  const ikutStatus = await db
    .select({ status: kehadiran.status, bil: count() })
    .from(kehadiran)
    .where(and(eq(kehadiran.organisasi_id, p.organisasiId), eq(kehadiran.pengguna_id, p.aktorId)))
    .groupBy(kehadiran.status);
  const bilStatus = (s: StatusKehadiranDb) => Number(ikutStatus.find((r) => r.status === s)?.bil ?? 0);

  // (ii) Expected, no kehadiran row. Whether the sesi is closed is the pure rule, so the filter is done here, not in SQL.
  const tiadaRekod = await db
    .select({
      sesiId: sesiHadir.id,
      tajuk: sesiHadir.tajuk,
      jenis: sesiHadir.jenis,
      mula: sesiHadir.mula,
      status: sesiHadir.status,
      panjangMinit: sesiHadir.panjang_minit,
    })
    .from(jangkaan)
    .innerJoin(sesiHadir, and(eq(sesiHadir.id, jangkaan.sesi_id), eq(sesiHadir.organisasi_id, jangkaan.organisasi_id)))
    .leftJoin(
      kehadiran,
      and(
        eq(kehadiran.sesi_id, jangkaan.sesi_id),
        eq(kehadiran.pengguna_id, jangkaan.pengguna_id),
        eq(kehadiran.organisasi_id, jangkaan.organisasi_id),
      ),
    )
    .where(and(eq(jangkaan.organisasi_id, p.organisasiId), eq(jangkaan.pengguna_id, p.aktorId), isNull(kehadiran.id)));

  const tidakHadir: BarisSaya[] = [];
  for (const r of tiadaRekod) {
    const keadaan = keadaanSesi({ status: r.status, mula: r.mula, panjang_minit: r.panjangMinit }, p.sekarang);
    // Not yet started (a clock set back) is not "absent"; an open sesi still offers the check-in.
    if (keadaan.jenis !== "ditutup" || keadaan.sebab === "belumMula") continue;
    tidakHadir.push({
      sesiId: r.sesiId,
      tajuk: r.tajuk,
      jenis: r.jenis,
      mula: r.mula,
      keadaan,
      status: "tidakHadir",
      pada: null,
      manual: false,
    });
  }

  const hadir: BarisSaya[] = ditanda.map((r) => ({
    sesiId: r.sesiId,
    tajuk: r.tajuk,
    jenis: r.jenis,
    mula: r.mula,
    keadaan: keadaanSesi({ status: r.status, mula: r.mula, panjang_minit: r.panjangMinit }, p.sekarang),
    status: r.statusHadir,
    pada: r.pada,
    manual: r.manual,
  }));

  return {
    baris: [...hadir, ...tidakHadir].sort(terbaru).slice(0, p.had),
    jumlah: { hadir: bilStatus("hadir"), lewat: bilStatus("lewat"), tidakHadir: tidakHadir.length },
  };
}
