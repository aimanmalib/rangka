// Harness for the service tests and property tests: one organisation with users, sumber and settings, plus the
// arithmetic that turns a generated range into a valid request. Invented data only. No default setting is asserted:
// every limit comes from the generated or fixture settings.

import { type Tetapan, tambahHari } from "@rangka/teras";
import { type Db, skema } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli, tulisTetapanOrg } from "@rangka/teras/ujian";
import { eq } from "drizzle-orm";
import fc from "fast-check";
import { type StatusTempahan, tempahan } from "../db/skema";
import { julatTanpaUbahJam, tempatanKeUtc } from "../domain/waktu";
import { type ParamBuat, ubahStatus } from "../servis/tempahan";
import type { TetapanTempah } from "../tetapan/skema";
import { buatSumber, tetapanOrgContoh, tetapanTempahContoh, tulisTetapanTempahMentah } from "./fixture";
import { arbJulat, arbTarikh, arbTetapanTempah, arbZon, type JulatSlot } from "./penjana";

/** Open from 00:00 to 23:59 every day, so only the settings (not the hours) decide what is bookable. */
export const jamPenuh = { buka: "00:00", tutup: "23:59" } as const;
const minitTutupPenuh = 23 * 60 + 59;

export function waktuSemuaHari(): Tetapan["waktuOperasi"] {
  const hari = () => ({ ...jamPenuh });
  return { isn: hari(), sel: hari(), rab: hari(), kha: hari(), jum: hari(), sab: hari(), aha: hari() };
}

export interface Persediaan {
  organisasiId: string;
  zon: string;
  tetapan: TetapanTempah;
  pentadbirId: string;
  stafId: string;
  penggunaId: string;
  sumberIds: string[];
}

/** An organisation with a pentadbir, a staf and a pengguna, `bilSumber` active sumber of the first type, and settings. */
export async function sediakanOrg(
  db: Db,
  id: string,
  pilihan: { zon?: string; waktuOperasi?: Tetapan["waktuOperasi"]; tetapan?: TetapanTempah; bilSumber?: number } = {},
): Promise<Persediaan> {
  const tetapan = pilihan.tetapan ?? tetapanTempahContoh();
  const orgLalai = tetapanOrgContoh();
  const zon = pilihan.zon ?? orgLalai.zonMasa;
  await buatOrganisasi(db, id);
  await tulisTetapanOrg(
    db,
    id,
    tetapanOrgContoh({ zonMasa: zon, waktuOperasi: pilihan.waktuOperasi ?? orgLalai.waktuOperasi }),
  );
  await tulisTetapanTempahMentah(db, id, tetapan);
  const pentadbirId = `pentadbir-${id}`;
  const stafId = `staf-${id}`;
  const penggunaId = `pengguna-${id}`;
  await buatPenggunaDanAhli(db, id, pentadbirId, "pentadbir");
  await buatPenggunaDanAhli(db, id, stafId, "staf");
  await buatPenggunaDanAhli(db, id, penggunaId, "pengguna");
  const jenis = tetapan.jenisSumber[0]?.kunci ?? "";
  const sumberIds = Array.from({ length: pilihan.bilSumber ?? 1 }, (_, i) => `${id}-s${i}`);
  for (const sumberId of sumberIds) await buatSumber(db, id, sumberId, jenis);
  return { organisasiId: id, zon, tetapan, pentadbirId, stafId, penggunaId, sumberIds };
}

export async function bilTempahan(db: Db, organisasiId: string): Promise<number> {
  return (await db.select({ id: tempahan.id }).from(tempahan).where(eq(tempahan.organisasi_id, organisasiId))).length;
}

/** Audit rows of an organisation (all of them, oldest first by insertion). */
export async function barisAudit(db: Db, organisasiId: string) {
  return db.select().from(skema.audit).where(eq(skema.audit.organisasi_id, organisasiId));
}

/** True when the local range has the same real length as its wall-clock length, i.e. no clock change inside it. */
export function tanpaUbahJam(tarikh: string, mulaMinit: number, tamatMinit: number, zon: string): boolean {
  const mula = tempatanKeUtc(tarikh, mulaMinit, zon);
  const tamat = tempatanKeUtc(tarikh, tamatMinit, zon);
  return mula !== null && tamat !== null && julatTanpaUbahJam(mula, tamat, mulaMinit, tamatMinit);
}

/** Inputs of one generated scenario: a zone, "today", a day offset, valid settings and a range in slots. */
export interface Dasar {
  zon: string;
  hari0: string;
  anjak: number;
  tetapan: TetapanTempah;
  julat: JulatSlot;
}

export const arbDasar: fc.Arbitrary<Dasar> = fc.record({
  zon: arbZon,
  hari0: arbTarikh,
  anjak: fc.nat(400),
  tetapan: arbTetapanTempah,
  julat: arbJulat,
});

/** A request that satisfies every limit of `tetapan` when the day is open 00:00–23:59. */
export interface Rancangan {
  tarikh: string;
  /** Local midnight of `hari0` in the zone, so "today" is `hari0` and every slot of today has not started yet. */
  sekarang: Date;
  /** Slot length, slots in a day, and slots in this range. */
  slot: number;
  bilSehari: number;
  bil: number;
  mulaIdx: number;
  mulaMinit: number;
  tamatMinit: number;
}

/** Slots that fit in a day open 00:00–23:59. */
export function bilSlotSehari(slot: number): number {
  return Math.floor(minitTutupPenuh / slot);
}

/**
 * Turn generated numbers into a valid request, or `null` when no valid one exists for these settings or when the
 * range would cross a clock change (those cases are covered by the pure DST properties, not here).
 * The range starts at slot index 1 or later, so it starts after local midnight (= `sekarang`).
 */
export function rancang(d: Dasar, bilKhas?: number): Rancangan | null {
  const slot = d.tetapan.panjangSlotMinit;
  const bilSehari = bilSlotSehari(slot);
  const bilMaks = d.tetapan.panjangMaksMinit / slot;
  const bil = Math.min(bilKhas ?? d.julat.bilSlot, bilMaks, bilSehari - 1);
  if (bil < 1) return null;
  const mulaIdx = 1 + (d.julat.mulaIdx % (bilSehari - bil));
  const tarikh = tambahHari(d.hari0, d.anjak % (d.tetapan.hariKeHadapan + 1));
  const tengahMalam = tempatanKeUtc(d.hari0, 0, d.zon);
  if (tengahMalam === null) return null;
  const mulaMinit = mulaIdx * slot;
  const tamatMinit = (mulaIdx + bil) * slot;
  if (!tanpaUbahJam(tarikh, 0, tamatMinit, d.zon)) return null;
  return { tarikh, sekarang: new Date(tengahMalam), slot, bilSehari, bil, mulaIdx, mulaMinit, tamatMinit };
}

/** Same as `arbDasar` but approval is required, so a new tempahan starts as `menunggu` and every status is reachable. */
export const arbDasarKelulusan: fc.Arbitrary<Dasar> = arbDasar.map((d) => ({
  ...d,
  tetapan: { ...d.tetapan, perluKelulusan: true },
}));

/**
 * The geometry of `rancang` when `bil` slots are wanted whatever the maximum booking length is (the maximum in the
 * copy of the settings used for planning is the whole day). For requests that deliberately go past the limit.
 */
export function rancangTanpaHad(d: Dasar, bil: number): Rancangan | null {
  const slot = d.tetapan.panjangSlotMinit;
  return rancang({ ...d, tetapan: { ...d.tetapan, panjangMaksMinit: bilSlotSehari(slot) * slot } }, bil);
}

/** Bring a new `menunggu` tempahan to `status` through the service, as a pentadbir. Throws if a step fails. */
export async function capaiStatus(
  db: Db,
  p: Persediaan,
  id: string,
  status: StatusTempahan,
  sekarang: Date,
): Promise<void> {
  if (status === "menunggu") return;
  const hasil = await ubahStatus(db, {
    organisasiId: p.organisasiId,
    aktorId: p.pentadbirId,
    id,
    ke: status,
    sekarang,
  });
  if (!hasil.ok) throw new Error(`could not reach ${status}: ${hasil.ralat}`);
}

/** The `buatTempahan` parameters of a plan. */
export function paramBuat(p: Persediaan, aktorId: string, sumberId: string, r: Rancangan): ParamBuat {
  return {
    organisasiId: p.organisasiId,
    aktorId,
    sumberId,
    tarikh: r.tarikh,
    mulaSlot: r.mulaMinit,
    tamatSlot: r.tamatMinit,
    sekarang: r.sekarang,
  };
}
