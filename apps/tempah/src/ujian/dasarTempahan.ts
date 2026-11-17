// Shared setup of the tempahan service tests. The values are owned by the tests (not the defaults file):
// a Monday 06:00 UTC "now", zone UTC, open 08:00–17:00 Monday to Friday, two organisations.

import { dbUjianTempah } from "../db/ujian";
import type { ParamBuat, RekodTempahan } from "../servis/tempahan";
import { buatTempahan } from "../servis/tempahan";
import { tetapanTempahContoh } from "./fixture";
import { type Persediaan, sediakanOrg } from "./servis";

export const SEKARANG = new Date(Date.UTC(2030, 0, 7, 6, 0, 0));
export const ISNIN = "2030-01-07";
export const SELASA = "2030-01-08";
export const SABTU = "2030-01-12";
export const slotUjian = 30;
export const maksUjian = 120;
export const hadHariUjian = 7;

/** Minutes since local midnight. */
export const jam = (j: number, m = 0): number => j * 60 + m;
/** UTC instant of `j:m` on `tarikh` in the zone UTC. */
export const utc = (tarikh: string, j: number, m = 0): number =>
  Date.parse(`${tarikh}T00:00:00Z`) + (j * 60 + m) * 60_000;

const buka = { buka: "08:00", tutup: "17:00" };
export const waktuKerja = { isn: buka, sel: buka, rab: buka, kha: buka, jum: buka, sab: null, aha: null };

export const tetapanUjian = tetapanTempahContoh({
  panjangSlotMinit: slotUjian,
  panjangMaksMinit: maksUjian,
  hariKeHadapan: hadHariUjian,
  perluKelulusan: true,
});

export interface Konteks {
  db: Awaited<ReturnType<typeof dbUjianTempah>>;
  a: Persediaan;
  b: Persediaan;
  sumberA: string;
  /** Request of staf of A for 10:00–11:00 on the Monday, with `ganti` applied. */
  param: (ganti?: Partial<ParamBuat>) => ParamBuat;
  /** `buatTempahan` that must succeed. */
  buatOk: (ganti?: Partial<ParamBuat>) => Promise<RekodTempahan>;
}

export async function sediakanDasar(): Promise<Konteks> {
  const db = await dbUjianTempah();
  const a = await sediakanOrg(db, "org-a", {
    zon: "UTC",
    waktuOperasi: waktuKerja,
    tetapan: tetapanUjian,
    bilSumber: 2,
  });
  const b = await sediakanOrg(db, "org-b", { zon: "UTC", waktuOperasi: waktuKerja, tetapan: tetapanUjian });
  const sumberA = a.sumberIds[0] ?? "";
  const param = (ganti: Partial<ParamBuat> = {}): ParamBuat => ({
    organisasiId: a.organisasiId,
    aktorId: a.stafId,
    sumberId: sumberA,
    tarikh: ISNIN,
    mulaSlot: jam(10),
    tamatSlot: jam(11),
    sekarang: SEKARANG,
    ...ganti,
  });
  const buatOk = async (ganti: Partial<ParamBuat> = {}): Promise<RekodTempahan> => {
    const hasil = await buatTempahan(db, param(ganti));
    if (!hasil.ok) throw new Error(`expected ok, got ${hasil.ralat}`);
    return hasil.tempahan;
  };
  return { db, a, b, sumberA, param, buatOk };
}
