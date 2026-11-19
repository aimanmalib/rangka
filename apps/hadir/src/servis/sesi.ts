// Sesi service, write side (R2, R3, R5): open and close. Every query filters by `organisasi_id`, so a sesi id from another
// organisation behaves as not found. `sekarang` is a parameter (epoch ms); nothing here reads a clock. Expected failures are
// values (`Gagal`); only `RalatAkses` throws. Permissions come from `domain/izin.ts` (R10) through `servis/akses.ts`.
// No kod is ever read, returned, audited or written into an error here.

import { type Gagal, gagal, isPeranan, type Peranan, panjangAksara } from "@rangka/teras";
import { catatAudit, type Db, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { jangkaan, sesiHadir } from "../db/skema";
import { pilihJangkaan } from "../domain/jangkaan";
import { type HadTetapanHadir, hadTetapanHadir } from "../tetapan/skema";
import { pastikanIzin, pastikanPemilik, pastikanSebahagian } from "./akses";
import { keadaanSesi, type RekodSesi, tutupLuputSatu, tutupManual } from "./sesiTutup";
import { bacaTetapanHadir } from "./tetapan";

export { tutupLuput, tutupLuputSatu } from "./sesiTutup";

/** Who is expected: every member holding one of `peranan` (omitted: the `peranJangkaan` setting), or a chosen subset. */
export type PilihanJangkaan =
  | { peranan?: readonly Peranan[]; pengguna?: undefined }
  | { pengguna: readonly string[]; peranan?: undefined };

export interface ParamBukaSesi {
  organisasiId: string;
  aktorId: string;
  tajuk: string;
  /** A `kunci` of `jenisSesi` in the organisation's Hadir settings. */
  jenis: string;
  /** Planned length; omitted: the `panjangSesiMinit` setting. */
  panjangMinit?: number;
  jangkaan: PilihanJangkaan;
  /** Becomes `mula`. */
  sekarang: number;
  /** From config (`tetapan.borang.panjangTajukMaks`). */
  panjangTajukMaks: number;
  /** Bounds of an explicit `panjangMinit`; omitted: the config bounds. */
  hadPanjangSesi?: HadTetapanHadir["panjangSesiMinit"];
  /** Omitted: `crypto.randomUUID()`. */
  id?: string;
}

export type HasilBukaSesi = { ok: true; sesi: RekodSesi } | Gagal;

/** Ids or role names that are not valid, as the single `tidakDikenali` parameter of the error. */
const ralatJangkaan = (tidakDikenali: readonly string[]) =>
  gagal("ralat.hadir.sesi.jangkaan", { tidakDikenali: tidakDikenali.join(", ") });

/**
 * Open a sesi: `mula = sekarang`, state `dibuka`, the six settings copied onto it, the expected list stored as a snapshot,
 * one audit entry `sesi.buka`. Settings, members, inserts and audit share one write transaction, so the snapshot is
 * consistent. Validation failures return before anything is written.
 */
export async function bukaSesi(db: Db, p: ParamBukaSesi): Promise<HasilBukaSesi> {
  return db.transaction(async (tx): Promise<HasilBukaSesi> => {
    await pastikanIzin(tx, p.organisasiId, p.aktorId, "bukaSesi");

    const tajuk = typeof p.tajuk === "string" ? p.tajuk.trim() : "";
    if (tajuk === "" || panjangAksara(tajuk) > p.panjangTajukMaks) {
      return gagal("ralat.hadir.sesi.tajuk", { had: p.panjangTajukMaks });
    }

    const tetapan = await bacaTetapanHadir(tx, p.organisasiId);
    if (typeof p.jenis !== "string" || !tetapan.jenisSesi.some((j) => j.kunci === p.jenis)) {
      return gagal("ralat.hadir.sesi.jenis");
    }

    let panjangMinit = tetapan.panjangSesiMinit;
    if (p.panjangMinit !== undefined) {
      const had = p.hadPanjangSesi ?? hadTetapanHadir.panjangSesiMinit;
      const min = Math.max(had.min, 1);
      if (!Number.isSafeInteger(p.panjangMinit) || p.panjangMinit < min || p.panjangMinit > had.maks) {
        return gagal("ralat.hadir.sesi.panjang", { min, maks: had.maks });
      }
      panjangMinit = p.panjangMinit;
    }

    const ahli = await tx
      .select({ penggunaId: skema.ahli.pengguna_id, peranan: skema.ahli.peranan })
      .from(skema.ahli)
      .where(eq(skema.ahli.organisasi_id, p.organisasiId));
    const ahliOrg = ahli.map((a) => ({ penggunaId: a.penggunaId, peranan: a.peranan as Peranan }));

    let mod: ReturnType<typeof pilihJangkaan>;
    if (p.jangkaan.pengguna !== undefined) {
      const dipilih: unknown = p.jangkaan.pengguna;
      if (!Array.isArray(dipilih) || !dipilih.every((id): id is string => typeof id === "string")) {
        return ralatJangkaan([]);
      }
      mod = pilihJangkaan(ahliOrg, { jenis: "pilihan", penggunaIds: dipilih });
    } else {
      const dipilih: unknown = p.jangkaan.peranan ?? tetapan.peranJangkaan;
      if (!Array.isArray(dipilih)) return ralatJangkaan([]);
      const salah = dipilih.filter((r) => !isPeranan(r)).map(String);
      if (salah.length > 0) return ralatJangkaan(salah);
      mod = pilihJangkaan(ahliOrg, { jenis: "peranan", peranan: dipilih as Peranan[] });
    }
    if (!mod.ok) return ralatJangkaan(mod.tidakDikenali);

    const id = p.id ?? crypto.randomUUID();
    const [baris] = await tx
      .insert(sesiHadir)
      .values({
        id,
        organisasi_id: p.organisasiId,
        tajuk,
        jenis: p.jenis,
        pembuka_id: p.aktorId,
        mula: p.sekarang,
        panjang_minit: panjangMinit,
        status: "dibuka",
        tamat: null,
        panjang_kod: tetapan.panjangKod,
        saat_putaran: tetapan.saatPutaran,
        grace: tetapan.grace,
        had_salah: tetapan.hadSalah,
        saat_kunci: tetapan.saatKunci,
        lewat_minit: tetapan.lewatMinit,
      })
      .returning();
    if (baris === undefined) throw new Error("bukaSesi: insert returned no row");

    if (mod.ids.length > 0) {
      await tx
        .insert(jangkaan)
        .values(mod.ids.map((penggunaId) => ({ sesi_id: id, pengguna_id: penggunaId, organisasi_id: p.organisasiId })));
    }

    // The title stays out of `butiran` (the row holds it); nothing here can hold a kod.
    await catatAudit(tx, {
      organisasiId: p.organisasiId,
      aktorId: p.aktorId,
      tindakan: "sesi.buka",
      sasaran: `sesi:${id}`,
      butiran: {
        jenis: p.jenis,
        panjangMinit,
        mod: p.jangkaan.pengguna !== undefined ? "pilihan" : "peranan",
        bilJangkaan: mod.ids.length,
      },
    });
    return { ok: true, sesi: baris };
  });
}

export interface ParamTutupSesi {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
}

export type HasilTutupSesi = { ok: true; sesi: RekodSesi } | Gagal;

/**
 * Close a sesi by hand. Not in this organisation or unknown: `ralat.hadir.tidakDijumpai`. Already closed, or past its
 * length: `ralat.hadir.sesiDitutup`, and a sesi that was past its length is closed lazily in the same transaction
 * (`tamat = mula + panjang`, actor none). Otherwise `tamat = max(sekarang, mula)` and the codes are erased with the status
 * change. A sesi whose `mula` lies after `sekarang` (clock set back) may be closed; kehadiran rows are kept.
 */
export async function tutupSesi(db: Db, p: ParamTutupSesi): Promise<HasilTutupSesi> {
  return db.transaction(async (tx): Promise<HasilTutupSesi> => {
    const peranan = await pastikanSebahagian(tx, p.organisasiId, p.aktorId, "tutupSesi");

    const [sesi] = await tx
      .select()
      .from(sesiHadir)
      .where(and(eq(sesiHadir.id, p.sesiId), eq(sesiHadir.organisasi_id, p.organisasiId)))
      .limit(1);
    if (sesi === undefined) return gagal("ralat.hadir.tidakDijumpai");
    pastikanPemilik(peranan, p.aktorId, "tutupSesi", sesi);

    const keadaan = keadaanSesi(sesi, p.sekarang);
    if (keadaan.jenis === "ditutup" && keadaan.sebab !== "belumMula") {
      if (sesi.status === "dibuka") await tutupLuputSatu(tx, sesi);
      return gagal("ralat.hadir.sesiDitutup");
    }

    await tutupManual(tx, sesi, p.aktorId, p.sekarang);
    return { ok: true, sesi: { ...sesi, status: "ditutup", tamat: Math.max(p.sekarang, sesi.mula) } };
  });
}
