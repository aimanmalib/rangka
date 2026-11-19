// Check-in service (R7, R8): `daftarMasuk`, steps 1 to 7 of the design, in one write transaction.
// Expected failures are RETURNED, so the transaction commits what must persist (the wrong-attempt counter, a lazy close).
// Only `RalatAkses` throws and rolls everything back. Every query filters by `organisasi_id`; `sekarang` is a parameter.
// The kod is never read into an audit row, error, param or log; the typed value is only compared, never stored.

import { adalahRalatSibuk, type Gagal, gagal } from "@rangka/teras";
import { catatAudit, type Db } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { cubaanKod, jangkaan, kehadiran, type StatusKehadiranDb, sesiHadir } from "../db/skema";
import { keputusanCubaan, langkahCubaan } from "../domain/cubaan";
import { type Acak, bentukKodSah, padanKod } from "../domain/kod";
import { statusKehadiran } from "../domain/status";
import { indeksTetingkap, tetingkapDiterima } from "../domain/tetingkap";
import { pastikanIzin } from "./akses";
import { bacaKod, pastikanKod } from "./kod";
import { type DbTulis, keadaanSesi, type RekodSesi, sudahLuput, tutupLuputSatu } from "./sesiTutup";

export interface ParamDaftarMasuk {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  /** The typed value. Compared only; never stored, audited or put in a result. */
  kod: string;
  sekarang: number;
  /** Test seam for the random source; defaults to `node:crypto`. */
  acak?: Acak;
}

/** Marked now (`sudahHadir: false`), or already marked earlier (`sudahHadir: true`, the first row untouched). */
export type BerjayaDaftar =
  | { ok: true; sudahHadir: true; pada: number }
  | { ok: true; sudahHadir: false; pada: number; status: StatusKehadiranDb; dijangka: boolean };

export type HasilDaftarMasuk = BerjayaDaftar | Gagal;

async function cariKehadiran(tx: DbTulis, organisasiId: string, sesiId: string, penggunaId: string) {
  const [baris] = await tx
    .select({ pada: kehadiran.pada })
    .from(kehadiran)
    .where(
      and(
        eq(kehadiran.sesi_id, sesiId),
        eq(kehadiran.organisasi_id, organisasiId),
        eq(kehadiran.pengguna_id, penggunaId),
      ),
    )
    .limit(1);
  return baris;
}

/**
 * Check in `aktorId` to a sesi with a typed kod.
 *
 * 1. Not a member: `RalatAkses` (as is any role the `daftarMasuk` cell of `domain/izin.ts` refuses; today none).
 * 2. Unknown or other-organisation id: `tidakDijumpai`. Past its length: lazy close, then `sesiDitutup`. Closed:
 *    `sesiDitutup`. Not started: `belumMula`. Nothing is inserted, counted or created on any of these.
 * 3. Already marked: success with the first row's `pada`, even with a wrong kod, and no counter change (decision 5).
 * 4. Locked out (`kunci_hingga > sekarang`): `terkunci { saat }`, with no code read or created. An ended lockout counts as 0.
 * 5. Shape (exactly `panjang_kod` digits) failing is a wrong code, counted like any other.
 * 6. The code of the current window is ensured; the accepted windows are the current one and, with `grace = 1`, `n − 1`
 *    only when its row exists (a past window is never created). No match counts one wrong attempt; the attempt that
 *    reaches `had_salah` starts the lockout, writes ONE `hadir.kunci` audit entry and is itself answered `kodSalah`.
 * 7. Match: insert `ON CONFLICT DO NOTHING RETURNING`; one row: counter erased, audit `kehadiran.daftar` without the kod.
 *    Zero rows (another writer won): the stored `pada` as `sudahHadir`.
 * A busy database after the timeout gives `ralat.hadir.sibuk`; a retry reaches step 3 or the unique index, never a second row.
 */
export async function daftarMasuk(db: Db, p: ParamDaftarMasuk): Promise<HasilDaftarMasuk> {
  try {
    return await db.transaction((tx) => proses(tx, p));
  } catch (ralat) {
    if (adalahRalatSibuk(ralat)) return gagal("ralat.hadir.sibuk");
    throw ralat;
  }
}

async function proses(tx: DbTulis, p: ParamDaftarMasuk): Promise<HasilDaftarMasuk> {
  // 1. Permission (every member may check in; a non-member is refused).
  await pastikanIzin(tx, p.organisasiId, p.aktorId, "daftarMasuk");

  // 2. The sesi, scoped to the organisation.
  const [sesi] = await tx
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.id, p.sesiId), eq(sesiHadir.organisasi_id, p.organisasiId)))
    .limit(1);
  if (sesi === undefined) return gagal("ralat.hadir.tidakDijumpai");
  if (sudahLuput(sesi, p.sekarang)) {
    await tutupLuputSatu(tx, sesi);
    return gagal("ralat.hadir.sesiDitutup");
  }
  const keadaan = keadaanSesi(sesi, p.sekarang);
  if (keadaan.jenis === "ditutup") {
    return gagal(keadaan.sebab === "belumMula" ? "ralat.hadir.belumMula" : "ralat.hadir.sesiDitutup");
  }

  // 3. Already marked is a success.
  const ada = await cariKehadiran(tx, sesi.organisasi_id, sesi.id, p.aktorId);
  if (ada !== undefined) return { ok: true, sudahHadir: true, pada: ada.pada };

  // 4. Lockout, decided before any code is read or created.
  const [cubaan] = await tx
    .select({ bil: cubaanKod.bil, kunciHingga: cubaanKod.kunci_hingga })
    .from(cubaanKod)
    .where(
      and(
        eq(cubaanKod.sesi_id, sesi.id),
        eq(cubaanKod.organisasi_id, sesi.organisasi_id),
        eq(cubaanKod.pengguna_id, p.aktorId),
      ),
    )
    .limit(1);
  const keputusan = keputusanCubaan(cubaan ?? { bil: 0, kunciHingga: null }, p.sekarang);
  if (keputusan.jenis === "terkunci") return gagal("ralat.hadir.terkunci", { saat: keputusan.saat });

  // 5 and 6. Shape, then the compare against the accepted windows.
  const padan = await padanDenganKod(tx, sesi, p);
  if (!padan) return kodSalah(tx, sesi, p, keputusan.bil);

  // 7. Insert the first row; a concurrent winner leaves zero rows here.
  const status = statusKehadiran(sesi.mula, p.sekarang, sesi.lewat_minit);
  const [disenarai] = await tx
    .select({ id: jangkaan.pengguna_id })
    .from(jangkaan)
    .where(
      and(
        eq(jangkaan.sesi_id, sesi.id),
        eq(jangkaan.organisasi_id, sesi.organisasi_id),
        eq(jangkaan.pengguna_id, p.aktorId),
      ),
    )
    .limit(1);
  const dijangka = disenarai !== undefined;
  const baru = await tx
    .insert(kehadiran)
    .values({
      id: crypto.randomUUID(),
      organisasi_id: sesi.organisasi_id,
      sesi_id: sesi.id,
      pengguna_id: p.aktorId,
      status,
      pada: p.sekarang,
      dijangka,
      manual: false,
      ditanda_oleh: null,
    })
    .onConflictDoNothing({ target: [kehadiran.sesi_id, kehadiran.pengguna_id] })
    .returning({ id: kehadiran.id });
  const [dicipta] = baru;
  if (dicipta === undefined) {
    const sedia = await cariKehadiran(tx, sesi.organisasi_id, sesi.id, p.aktorId);
    if (sedia === undefined) throw new Error("daftarMasuk: no row after a conflict");
    return { ok: true, sudahHadir: true, pada: sedia.pada };
  }

  await tx
    .delete(cubaanKod)
    .where(
      and(
        eq(cubaanKod.sesi_id, sesi.id),
        eq(cubaanKod.organisasi_id, sesi.organisasi_id),
        eq(cubaanKod.pengguna_id, p.aktorId),
      ),
    );
  await catatAudit(tx, {
    organisasiId: sesi.organisasi_id,
    aktorId: p.aktorId,
    tindakan: "kehadiran.daftar",
    sasaran: `kehadiran:${dicipta.id}`,
    butiran: { status, dijangka },
  });
  return { ok: true, sudahHadir: false, pada: p.sekarang, status, dijangka };
}

/**
 * Steps 5 and 6a: a wrong shape never reaches the store. Otherwise the code of the current window is ensured (the one
 * creator, `pastikanKod`), and the typed value is compared in constant time with every accepted window. Window `n − 1`
 * is only read, never created. The loop does not stop at the first hit, so the time does not depend on which window matched.
 */
async function padanDenganKod(tx: DbTulis, sesi: RekodSesi, p: ParamDaftarMasuk): Promise<boolean> {
  const taip = typeof p.kod === "string" ? p.kod : "";
  if (!bentukKodSah(taip, sesi.panjang_kod)) return false;

  const n = indeksTetingkap(sesi.mula, sesi.saat_putaran, p.sekarang);
  if (n === null) return false; // unreachable: the state check above refuses a sesi not started
  const grace = sesi.grace === 1 ? 1 : 0;
  let padan = false;
  for (const tetingkap of tetingkapDiterima(n, grace)) {
    const simpan =
      tetingkap === n ? await pastikanKod(tx, sesi, n, p.acak, p.sekarang) : await bacaKod(tx, sesi, tetingkap);
    if (simpan !== null && padanKod(taip, simpan)) padan = true;
  }
  return padan;
}

/** A wrong or expired kod: count it; the attempt that reaches the limit starts the lockout and is audited once. */
async function kodSalah(tx: DbTulis, sesi: RekodSesi, p: ParamDaftarMasuk, bil: number): Promise<Gagal> {
  const langkah = langkahCubaan(bil, sesi.had_salah, sesi.saat_kunci, p.sekarang);
  await tx
    .insert(cubaanKod)
    .values({
      sesi_id: sesi.id,
      pengguna_id: p.aktorId,
      organisasi_id: sesi.organisasi_id,
      bil: langkah.bil,
      kunci_hingga: langkah.kunciHingga,
      dikemas_kini_pada: p.sekarang,
    })
    .onConflictDoUpdate({
      target: [cubaanKod.sesi_id, cubaanKod.pengguna_id],
      set: { bil: langkah.bil, kunci_hingga: langkah.kunciHingga, dikemas_kini_pada: p.sekarang },
    });
  if (langkah.mulaKunci) {
    await catatAudit(tx, {
      organisasiId: sesi.organisasi_id,
      aktorId: p.aktorId,
      tindakan: "hadir.kunci",
      sasaran: `sesi:${sesi.id}`,
      butiran: { bil: langkah.bil, saatKunci: sesi.saat_kunci },
    });
  }
  return gagal("ralat.hadir.kodSalah");
}
