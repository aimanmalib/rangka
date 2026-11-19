// Manual mark and its undo (R7, R10): `tandaManual`, `batalManual`. Each runs in ONE write transaction (write lock first,
// like `daftarMasuk`); expected failures are RETURNED so a lazy close still commits, only `RalatAkses` throws and rolls back.
// Every query filters by `organisasi_id`; `sekarang` is a parameter; `hariTandaManual` is read from the settings at call time.
// No kod is read, stored or audited here.

import { adalahRalatSibuk, type Gagal, gagal } from "@rangka/teras";
import { catatAudit, type Db, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { dalamTempohManual } from "../domain/manual";
import { statusKehadiran } from "../domain/status";
import { pastikanPemilik, pastikanSebahagian } from "./akses";
import type { BerjayaDaftar } from "./daftarMasuk";
import { type DbTulis, type RekodSesi, sudahLuput, tutupLuputSatu } from "./sesiTutup";
import { bacaTetapanHadir } from "./tetapan";

export interface ParamManual {
  organisasiId: string;
  /** The marker: opener of the sesi (staf) or a pentadbir. */
  aktorId: string;
  sesiId: string;
  /** The person marked (or whose mark is undone). */
  penggunaId: string;
  sekarang: number;
}

/** Same shape as a check-in: marked now, or already marked earlier with the first row untouched. */
export type HasilTandaManual = BerjayaDaftar | Gagal;

export type HasilBatalManual = { ok: true } | Gagal;

/**
 * Steps (a) to (d) shared by both: role has the right for some sesi (before any sesi is read), the sesi of THIS
 * organisation, ownership, then the lazy close and the window after close. A refusal here is a value.
 */
async function sediakan(tx: DbTulis, p: ParamManual): Promise<{ ok: true; sesi: RekodSesi } | Gagal> {
  const peranan = await pastikanSebahagian(tx, p.organisasiId, p.aktorId, "tandaManual");

  const [sesi] = await tx
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.id, p.sesiId), eq(sesiHadir.organisasi_id, p.organisasiId)))
    .limit(1);
  if (sesi === undefined) return gagal("ralat.hadir.tidakDijumpai");
  pastikanPemilik(peranan, p.aktorId, "tandaManual", sesi);

  // An open sesi past its length is closed here; the window counts from its planned end, which is what is stored.
  if (sudahLuput(sesi, p.sekarang)) await tutupLuputSatu(tx, sesi);

  const { hariTandaManual } = await bacaTetapanHadir(tx, p.organisasiId);
  const tempoh = dalamTempohManual(
    { status: sesi.status, mula: sesi.mula, panjangMinit: sesi.panjang_minit, tamat: sesi.tamat },
    hariTandaManual,
    p.sekarang,
  );
  if (tempoh === "belumMula") return gagal("ralat.hadir.belumMula");
  if (tempoh === "sudahLepas") return gagal("ralat.hadir.manual.sudahLepas");
  return { ok: true, sesi };
}

async function cariBaris(tx: DbTulis, sesi: RekodSesi, penggunaId: string) {
  const [baris] = await tx
    .select({ id: kehadiran.id, pada: kehadiran.pada, manual: kehadiran.manual })
    .from(kehadiran)
    .where(
      and(
        eq(kehadiran.sesi_id, sesi.id),
        eq(kehadiran.organisasi_id, sesi.organisasi_id),
        eq(kehadiran.pengguna_id, penggunaId),
      ),
    )
    .limit(1);
  return baris;
}

/**
 * Mark `penggunaId` present by hand.
 * (a) role may mark some sesi, else `RalatAkses` before any read; (b) unknown or other-organisation sesi: `tidakDijumpai`;
 * (c) a sesi the marker may not mark (staf, not the opener): `RalatAkses`; (d) lazy close, then `belumMula` or
 * `manual.sudahLepas`; (e) not a member of the organisation: `manual.bukanAhli` (off the expected list is fine: an extra);
 * (f) already marked: success with the first row untouched; (g) insert `ON CONFLICT DO NOTHING RETURNING`, `manual = true`,
 * `ditanda_oleh` = the marker, `pada = sekarang`, `status` by the check-in rule, audit `kehadiran.manual` (the marker is the
 * actor). A busy database after the timeout gives `ralat.hadir.sibuk`; a retry reaches (f).
 */
export async function tandaManual(db: Db, p: ParamManual): Promise<HasilTandaManual> {
  try {
    return await db.transaction((tx) => prosesTanda(tx, p));
  } catch (ralat) {
    if (adalahRalatSibuk(ralat)) return gagal("ralat.hadir.sibuk");
    throw ralat;
  }
}

async function prosesTanda(tx: DbTulis, p: ParamManual): Promise<HasilTandaManual> {
  const sedia = await sediakan(tx, p);
  if (!sedia.ok) return sedia;
  const { sesi } = sedia;

  const [ahli] = await tx
    .select({ id: skema.ahli.pengguna_id })
    .from(skema.ahli)
    .where(and(eq(skema.ahli.organisasi_id, p.organisasiId), eq(skema.ahli.pengguna_id, p.penggunaId)))
    .limit(1);
  if (ahli === undefined) return gagal("ralat.hadir.manual.bukanAhli");

  const ada = await cariBaris(tx, sesi, p.penggunaId);
  if (ada !== undefined) return { ok: true, sudahHadir: true, pada: ada.pada };

  const [disenarai] = await tx
    .select({ id: jangkaan.pengguna_id })
    .from(jangkaan)
    .where(
      and(
        eq(jangkaan.sesi_id, sesi.id),
        eq(jangkaan.organisasi_id, sesi.organisasi_id),
        eq(jangkaan.pengguna_id, p.penggunaId),
      ),
    )
    .limit(1);
  const dijangka = disenarai !== undefined;
  const status = statusKehadiran(sesi.mula, p.sekarang, sesi.lewat_minit);

  const [dicipta] = await tx
    .insert(kehadiran)
    .values({
      id: crypto.randomUUID(),
      organisasi_id: sesi.organisasi_id,
      sesi_id: sesi.id,
      pengguna_id: p.penggunaId,
      status,
      pada: p.sekarang,
      dijangka,
      manual: true,
      ditanda_oleh: p.aktorId,
    })
    .onConflictDoNothing({ target: [kehadiran.sesi_id, kehadiran.pengguna_id] })
    .returning({ id: kehadiran.id });
  if (dicipta === undefined) {
    const sedia2 = await cariBaris(tx, sesi, p.penggunaId);
    if (sedia2 === undefined) throw new Error("tandaManual: no row after a conflict");
    return { ok: true, sudahHadir: true, pada: sedia2.pada };
  }

  await catatAudit(tx, {
    organisasiId: sesi.organisasi_id,
    aktorId: p.aktorId,
    tindakan: "kehadiran.manual",
    sasaran: `kehadiran:${dicipta.id}`,
    butiran: { sesiId: sesi.id, penggunaId: p.penggunaId, dijangka, status },
  });
  return { ok: true, sudahHadir: false, pada: p.sekarang, status, dijangka };
}

/**
 * Undo a manual mark: same permission order and window as `tandaManual`. The row must exist and be manual, else
 * `manual.tidakWujud`: a self check-in is never undone here (the database trigger refuses it as well). The delete and the
 * audit entry `kehadiran.batalManual` share the transaction.
 */
export async function batalManual(db: Db, p: ParamManual): Promise<HasilBatalManual> {
  try {
    return await db.transaction((tx) => prosesBatal(tx, p));
  } catch (ralat) {
    if (adalahRalatSibuk(ralat)) return gagal("ralat.hadir.sibuk");
    throw ralat;
  }
}

async function prosesBatal(tx: DbTulis, p: ParamManual): Promise<HasilBatalManual> {
  const sedia = await sediakan(tx, p);
  if (!sedia.ok) return sedia;
  const { sesi } = sedia;

  const ada = await cariBaris(tx, sesi, p.penggunaId);
  if (ada === undefined || !ada.manual) return gagal("ralat.hadir.manual.tidakWujud");

  const dibuang = await tx
    .delete(kehadiran)
    .where(
      and(
        eq(kehadiran.id, ada.id),
        eq(kehadiran.organisasi_id, sesi.organisasi_id),
        eq(kehadiran.sesi_id, sesi.id),
        eq(kehadiran.manual, true),
      ),
    )
    .returning({ id: kehadiran.id });
  if (dibuang.length === 0) return gagal("ralat.hadir.manual.tidakWujud");

  await catatAudit(tx, {
    organisasiId: sesi.organisasi_id,
    aktorId: p.aktorId,
    tindakan: "kehadiran.batalManual",
    sasaran: `kehadiran:${ada.id}`,
    butiran: { sesiId: sesi.id, penggunaId: p.penggunaId },
  });
  return { ok: true };
}
