// Property P7 / R14: a "try again" after a busy database never creates a second kehadiran and never counts a wrong attempt.
// The busy error is injected at the write transaction of the check-in service, on the first call only; the answer, the
// rows, the audit and the counter are then read back from the real test database. Codes, limits and times come from
// the shared helpers; nothing asserts a default of `konfig.json`.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { bacaTetapan, senaraiAudit } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { formatPada } from "../domain/borangKod";
import { barisKehadiran, bilCubaan, KOD_ACAK } from "../ujian/bantuDaftar";
import { bahanDaftar, dbSibuk, konteksAhli, sediakanDaftar } from "../ujian/bantuJawab";
import { T } from "../ujian/bantuSesi";
import type { DuaOrganisasi } from "../ujian/fixture";
import { type BahanDaftar, jawabDaftar } from "./jawabDaftar";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;
const SEKARANG = T + 1000;
/** Later than the first call but inside the same code window, so a stored `pada` that changed would show. */
const KEMUDIAN = SEKARANG + 5000;
/** More audit rows than any test here writes. */
const HAD_AUDIT = 1000;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDaftar(db);
});

/** Check-in calls as one person; the FIRST `dapatDb` call gets the busy view, every later one the real database. */
function bahanSibukSekali(bila: "sebelum" | "selepas", sekarang: number): BahanDaftar {
  const konteks = (): Promise<KonteksOrg> => konteksAhli(db, d.a.id, d.a.slug, d.a.pengguna[0] as string);
  let panggilan = 0;
  return {
    ...bahanDaftar(db, konteks, sekarang),
    dapatDb: async () => (panggilan++ === 0 ? dbSibuk(db, bila) : db),
  };
}

const biasa = (sekarang: number): BahanDaftar =>
  bahanDaftar(db, () => konteksAhli(db, d.a.id, d.a.slug, d.a.pengguna[0] as string), sekarang);

const bilAuditDaftar = async () =>
  (await senaraiAudit(db, d.a.id, HAD_AUDIT)).filter((a) => a.tindakan === "kehadiran.daftar").length;
const bilAuditSemua = async () => (await senaraiAudit(db, d.a.id, HAD_AUDIT)).length;
const teksPada = async (ms: number) => formatPada(ms, "ms", (await bacaTetapan(db, d.a.id)).zonMasa);

describe("jawabDaftar: a retry after a busy database (P7, R14)", () => {
  it("busy BEFORE the write: sibuk and nothing written; the retry marks once; a third call is sudahHadir with the same time", async () => {
    const auditAwal = await bilAuditSemua();
    const bahan = bahanSibukSekali("sebelum", SEKARANG);

    expect(await jawabDaftar(bahan, d.a.slug, "ms", "s1", KOD_ACAK)).toEqual({ jenis: "sibuk" });
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
    expect(await bilAuditSemua()).toBe(auditAwal);
    expect(await bilCubaan(db, "s1")).toBe(0);

    const ulang = await jawabDaftar(bahan, d.a.slug, "ms", "s1", KOD_ACAK);
    expect(ulang).toMatchObject({ jenis: "berjaya", pada: await teksPada(SEKARANG) });
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
    expect(await bilAuditDaftar()).toBe(1);

    const ketiga = await jawabDaftar(biasa(KEMUDIAN), d.a.slug, "ms", "s1", KOD_ACAK);
    expect(ketiga).toEqual({ jenis: "sudahHadir", pada: (ulang as { pada: string }).pada });
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
    expect(await bilAuditDaftar()).toBe(1);
    expect(await bilCubaan(db, "s1")).toBe(0);
  });

  it("busy AFTER the commit (the answer was lost): sibuk, then the retry is sudahHadir, one row, one audit, `pada` unchanged", async () => {
    const bahan = bahanSibukSekali("selepas", SEKARANG);

    expect(await jawabDaftar(bahan, d.a.slug, "ms", "s1", KOD_ACAK)).toEqual({ jenis: "sibuk" });
    // The write happened although the person saw "try again".
    const [baris] = await barisKehadiran(db, "s1");
    expect(baris?.pada).toBe(SEKARANG);
    expect(await bilAuditDaftar()).toBe(1);

    const ulang = await jawabDaftar(biasa(KEMUDIAN), d.a.slug, "ms", "s1", KOD_ACAK);
    expect(ulang).toEqual({ jenis: "sudahHadir", pada: await teksPada(SEKARANG) });
    const selepas = await barisKehadiran(db, "s1");
    expect(selepas).toHaveLength(1);
    expect(selepas[0]).toEqual(baris);
    expect(await bilAuditDaftar()).toBe(1);
  });

  it.each(["sebelum", "selepas"] as const)(
    "busy %s the write: neither the busy answer nor the retry counts a wrong attempt",
    async (bila) => {
      const bahan = bahanSibukSekali(bila, SEKARANG);
      expect(await jawabDaftar(bahan, d.a.slug, "ms", "s1", KOD_ACAK)).toEqual({ jenis: "sibuk" });
      expect(await bilCubaan(db, "s1")).toBe(0);
      const ulang = await jawabDaftar(bahan, d.a.slug, "ms", "s1", KOD_ACAK);
      expect(ulang.jenis).toBe(bila === "sebelum" ? "berjaya" : "sudahHadir");
      expect(await bilCubaan(db, "s1")).toBe(0);
      expect(await barisKehadiran(db, "s1")).toHaveLength(1);
    },
  );
});
