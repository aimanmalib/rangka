// Hadir part of the demo clone (demo R2). Copies the Hadir rows of the template organisation into a new demo
// organisation, inside the transaction that `klonTenan` opened.
//
// Every instant moves by the exact `delta` in ms, so an open sesi keeps its age: it is open in the copy for the rest of its
// planned length, and the lazy close of Hadir closes it then.
// One exception (J9): a template sesi that the lazy close shut at its planned end (`tamat = mula + panjang`) is copied as
// open when its shifted planned end is still after the clone instant. See `kerapkanDibuka`.
// Not copied: `kod_tetingkap` and `cubaan_kod` (a copy holds
// no code and no wrong-attempt counter; the first projector load creates a code). The immutability triggers of `kehadiran`
// only stop UPDATE and DELETE, so these INSERTs are allowed.

import { anjakMs } from "@rangka/teras";
import type { KonteksKlon, TxDemo } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";
import { jangkaan, kehadiran, sesiHadir, tetapanHadir } from "../db/skema";

export interface HasilKlonHadir {
  sesi: number;
  jangkaan: number;
  kehadiran: number;
  /** Template rows (of the three tables together) that were not copied, for the reasons given at `klonHadir`. */
  dilangkau: number;
  /** Sesi stored `ditutup` by the lazy close in the template that were copied as `dibuka` (J9). */
  dibukaSemula: number;
}

const MS_SEMINIT = 60_000;

/**
 * True for a template sesi that the lazy close shut at its planned end and whose shifted planned end is still after the
 * clone instant. In the copy's timeline that sesi has not reached its planned end yet, so the lazy close has not happened
 * there; copying `ditutup` would give every copy a sesi that was closed only because the template is old. A sesi closed
 * by hand (or before its planned end) has another `tamat` and is not matched.
 */
function kerapkanDibuka(
  s: Pick<typeof sesiHadir.$inferSelect, "status" | "mula" | "tamat" | "panjang_minit">,
  geser: (t: number) => number,
  sekarang: number,
): boolean {
  const panjang = s.panjang_minit * MS_SEMINIT;
  return s.status === "ditutup" && s.tamat === s.mula + panjang && geser(s.mula) + panjang > sekarang;
}

/**
 * Copy `tetapan_hadir`, `sesi_hadir`, `jangkaan` and `kehadiran`. Every row gets a new id where it has one, and the new
 * organisation id. `pembuka_id`, `pengguna_id` and `ditanda_oleh` are remapped through the user map of the clone.
 *
 * A row that points at a user who is not a member of the template (removed from the organisation later) is SKIPPED and
 * counted in `dilangkau`; no user is invented for it. This covers a sesi whose opener is no member (the sesi and all its
 * rows are skipped), an expected person or an attendee who is no member, and a manual mark whose marker is no member
 * (it cannot be turned into a non-manual row: the `manual` CHECK ties the flag to the marker).
 */
export async function klonHadir(tx: TxDemo, ctx: KonteksKlon): Promise<HasilKlonHadir> {
  const geser = (t: number): number => anjakMs(t, ctx.delta);
  let dilangkau = 0;
  let dibukaSemula = 0;

  const [tetapanAsal] = await tx
    .select()
    .from(tetapanHadir)
    .where(eq(tetapanHadir.organisasi_id, ctx.templatOrgId))
    .limit(1);
  if (tetapanAsal !== undefined) {
    await tx.insert(tetapanHadir).values({
      organisasi_id: ctx.baharuOrgId,
      data: tetapanAsal.data,
      dikemas_kini_pada: geser(tetapanAsal.dikemas_kini_pada),
    });
  }

  const sesiAsal = await tx
    .select()
    .from(sesiHadir)
    .where(eq(sesiHadir.organisasi_id, ctx.templatOrgId))
    .orderBy(asc(sesiHadir.mula), asc(sesiHadir.id));
  const petaSesi = new Map<string, string>();
  const sesiBaharu: (typeof sesiHadir.$inferInsert)[] = [];
  for (const s of sesiAsal) {
    const pembuka = ctx.peta.pengguna.get(s.pembuka_id);
    if (pembuka === undefined) {
      dilangkau += 1;
      continue;
    }
    const id = ctx.baruId();
    petaSesi.set(s.id, id);
    const buka = kerapkanDibuka(s, geser, ctx.sekarang);
    if (buka) dibukaSemula += 1;
    sesiBaharu.push({
      ...s,
      id,
      organisasi_id: ctx.baharuOrgId,
      pembuka_id: pembuka,
      mula: geser(s.mula),
      ...(buka ? { status: "dibuka" as const, tamat: null } : { tamat: s.tamat === null ? null : geser(s.tamat) }),
    });
  }
  if (sesiBaharu.length > 0) await tx.insert(sesiHadir).values(sesiBaharu);

  const jangkaanAsal = await tx.select().from(jangkaan).where(eq(jangkaan.organisasi_id, ctx.templatOrgId));
  const jangkaanBaharu: (typeof jangkaan.$inferInsert)[] = [];
  for (const j of jangkaanAsal) {
    const sesiId = petaSesi.get(j.sesi_id);
    const penggunaId = ctx.peta.pengguna.get(j.pengguna_id);
    if (sesiId === undefined || penggunaId === undefined) {
      dilangkau += 1;
      continue;
    }
    jangkaanBaharu.push({ sesi_id: sesiId, pengguna_id: penggunaId, organisasi_id: ctx.baharuOrgId });
  }
  if (jangkaanBaharu.length > 0) await tx.insert(jangkaan).values(jangkaanBaharu);

  const kehadiranAsal = await tx
    .select()
    .from(kehadiran)
    .where(eq(kehadiran.organisasi_id, ctx.templatOrgId))
    .orderBy(asc(kehadiran.pada), asc(kehadiran.id));
  const kehadiranBaharu: (typeof kehadiran.$inferInsert)[] = [];
  for (const k of kehadiranAsal) {
    const sesiId = petaSesi.get(k.sesi_id);
    const penggunaId = ctx.peta.pengguna.get(k.pengguna_id);
    const penanda = k.ditanda_oleh === null ? null : (ctx.peta.pengguna.get(k.ditanda_oleh) ?? undefined);
    if (sesiId === undefined || penggunaId === undefined || penanda === undefined) {
      dilangkau += 1;
      continue;
    }
    kehadiranBaharu.push({
      ...k,
      id: ctx.baruId(),
      organisasi_id: ctx.baharuOrgId,
      sesi_id: sesiId,
      pengguna_id: penggunaId,
      ditanda_oleh: penanda,
      pada: geser(k.pada),
    });
  }
  if (kehadiranBaharu.length > 0) await tx.insert(kehadiran).values(kehadiranBaharu);

  return {
    sesi: sesiBaharu.length,
    jangkaan: jangkaanBaharu.length,
    kehadiran: kehadiranBaharu.length,
    dilangkau,
    dibukaSemula,
  };
}
