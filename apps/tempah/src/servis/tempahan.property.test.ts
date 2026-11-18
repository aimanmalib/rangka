// Properties P2, P5 and P6. Validates R3, R6, R7, R9.
//  P2: a range that starts exactly where a blocking one ends (or ends where it starts) is accepted.
//  P5: `ditolak` and `dibatalkan` never block, `menunggu` and `diluluskan` always do; `statusMenyekat` is exactly those two.
//  P6: a request that breaks one limit gets `ok: false`, writes no row and no audit entry, the key of that rule, and
//      `param.had` equals the settings value.
// Each run uses a fresh in-memory database. Limits come from the generated settings; no default number is asserted.

import { tambahHari } from "@rangka/teras";
import { and, eq, inArray } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { menyekat, statusMenyekat } from "../domain/bertindih";
import { tempatanKeUtc } from "../domain/waktu";
import { arbStatus } from "../ujian/penjana";
import {
  arbDasar,
  arbDasarKelulusan,
  barisAudit,
  bilSlotSehari,
  bilTempahan,
  capaiStatus,
  type Dasar,
  paramBuat,
  rancang,
  rancangTanpaHad,
  sediakanOrg,
  tanpaUbahJam,
  waktuSemuaHari,
} from "../ujian/servis";
import { buatTempahan, type ParamBuat } from "./tempahan";

const jalan = { numRuns: 40 };
/** Generous per-test limit: a run makes a dozen database calls. */
const masaHad = 60_000;

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;
let nombor = 0;

// One migrated database for the file. Every run gets its own organisation, so runs cannot see each other's rows.
beforeAll(async () => {
  db = await dbUjianTempah();
});

/** A new organisation (open 00:00–23:59 every day) built from a generated scenario. */
async function sediakan(d: Dasar) {
  nombor += 1;
  const p = await sediakanOrg(db, `org-p${nombor}`, { zon: d.zon, waktuOperasi: waktuSemuaHari(), tetapan: d.tetapan });
  return { p, sumberId: p.sumberIds[0] ?? "" };
}

async function bilMenyekat(sumberId: string): Promise<number> {
  const baris = await db
    .select({ id: tempahan.id })
    .from(tempahan)
    .where(and(eq(tempahan.sumber_id, sumberId), inArray(tempahan.status, ["menunggu", "diluluskan"])));
  return baris.length;
}

describe("P2 back-to-back ranges", { timeout: masaHad }, () => {
  it("accepts a range that starts where a blocking one ends, or ends where it starts", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasar, fc.integer({ min: 1, max: 8 }), fc.boolean(), async (d, bilLain, sesudah) => {
        const slot = d.tetapan.panjangSlotMinit;
        const bilMaks = d.tetapan.panjangMaksMinit / slot;
        const n = bilSlotSehari(slot);
        const bilA = Math.min(d.julat.bilSlot, bilMaks, n - 2);
        const bilB = Math.min(bilLain, bilMaks, n - 1 - bilA);
        fc.pre(bilA >= 1 && bilB >= 1);
        const rencana = rancangTanpaHad(d, bilA + bilB);
        fc.pre(rencana !== null);
        if (rencana === null) return;

        const { p, sumberId } = await sediakan(d);
        const minit = (idx: number) => idx * slot;
        const awal = rencana.mulaIdx;
        // A is the blocking range; B touches it on one side.
        const [aMula, bMula] = sesudah ? [awal, awal + bilA] : [awal + bilB, awal];
        const pA = {
          ...paramBuat(p, p.stafId, sumberId, rencana),
          mulaSlot: minit(aMula),
          tamatSlot: minit(aMula + bilA),
        };
        const pB = { ...pA, mulaSlot: minit(bMula), tamatSlot: minit(bMula + bilB) };

        const a = await buatTempahan(db, pA);
        expect(a.ok).toBe(true);
        const b = await buatTempahan(db, { ...pB, aktorId: p.pentadbirId });
        expect(b).toMatchObject({ ok: true });
        if (a.ok && b.ok) {
          expect(sesudah ? b.tempahan.mula === a.tempahan.tamat : b.tempahan.tamat === a.tempahan.mula).toBe(true);
        }
        expect(await bilMenyekat(sumberId)).toBe(2);
      }),
      jalan,
    );
  });
});

describe("P5 blocking statuses", { timeout: masaHad }, () => {
  it("lists exactly menunggu and diluluskan as blocking", () => {
    expect([...statusMenyekat].sort()).toEqual(["diluluskan", "menunggu"]);
    fc.assert(
      fc.property(arbStatus, (status) => {
        expect(menyekat(status)).toBe(status === "menunggu" || status === "diluluskan");
      }),
    );
  });

  it("accepts a new tempahan over a rejected or cancelled one and refuses one over a pending or approved one", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasarKelulusan, arbStatus, fc.boolean(), async (d, status, geser) => {
        const r = rancang(d);
        fc.pre(r !== null);
        if (r === null) return;
        const { p, sumberId } = await sediakan(d);
        const asal = paramBuat(p, p.stafId, sumberId, r);
        const pertama = await buatTempahan(db, asal);
        if (!pertama.ok) throw new Error(`setup: ${pertama.ralat}`);
        expect(pertama.tempahan.status).toBe("menunggu");
        await capaiStatus(db, p, pertama.tempahan.id, status, r.sekarang);

        // The new range is the same range, or (for two slots or more, when it still fits in the day and does not cross
        // a clock change) shifted by one slot so it overlaps only partly.
        const bolehGeser =
          geser &&
          r.bil >= 2 &&
          r.mulaIdx + r.bil < r.bilSehari &&
          tanpaUbahJam(asal.tarikh, 0, r.tamatMinit + r.slot, d.zon);
        const sama = !bolehGeser;
        const baharu: ParamBuat = {
          ...asal,
          aktorId: p.pentadbirId,
          mulaSlot: asal.mulaSlot + (sama ? 0 : r.slot),
          tamatSlot: asal.tamatSlot + (sama ? 0 : r.slot),
        };
        const kedua = await buatTempahan(db, baharu);

        const sepatutnyaSekat = status === "menunggu" || status === "diluluskan"; // written out, not taken from the code under test
        if (sepatutnyaSekat) {
          expect(kedua).toMatchObject({ ok: false, ralat: "ralat.tempah.bertindih" });
          expect(await bilMenyekat(sumberId)).toBe(1);
          expect(await bilTempahan(db, p.organisasiId)).toBe(1);
        } else {
          expect(kedua.ok).toBe(true);
          expect(await bilMenyekat(sumberId)).toBe(1);
          expect(await bilTempahan(db, p.organisasiId)).toBe(2);
        }
      }),
      jalan,
    );
  });
});

type Pelanggaran =
  | "panjangMaks"
  | "hariKeHadapan"
  | "masaLepas"
  | "sempadanSlot"
  | "julatSongsang"
  | "luarWaktuOperasi";
const arbPelanggaran: fc.Arbitrary<Pelanggaran> = fc.constantFrom(
  "panjangMaks",
  "hariKeHadapan",
  "masaLepas",
  "sempadanSlot",
  "julatSongsang",
  "luarWaktuOperasi",
);

/** Scenarios where a range one slot longer than the maximum still fits in the day. */
const arbDasarPanjang = arbDasar.filter(
  (d) => bilSlotSehari(d.tetapan.panjangSlotMinit) >= d.tetapan.panjangMaksMinit / d.tetapan.panjangSlotMinit + 2,
);

describe("P6 limits", { timeout: masaHad }, () => {
  it("accepts the plan the violations below are built from (so a rejection is caused by the change)", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasar, async (d) => {
        const r = rancang(d);
        fc.pre(r !== null);
        if (r === null) return;
        const { p, sumberId } = await sediakan(d);
        expect((await buatTempahan(db, paramBuat(p, p.stafId, sumberId, r))).ok).toBe(true);
      }),
      jalan,
    );
  });

  it("rejects a request that breaks one limit with the key of that rule and writes nothing", async () => {
    await fc.assert(
      fc.asyncProperty(
        arbDasarPanjang,
        arbPelanggaran,
        fc.nat(2 * 86_400_000),
        fc.boolean(),
        async (d, pelanggaran, lebihMs, varian) => {
          const { tetapan } = d;
          const slot = tetapan.panjangSlotMinit;
          const bilMaks = tetapan.panjangMaksMinit / slot;
          const dasar = rancang(d);
          fc.pre(dasar !== null);
          if (dasar === null) return;
          let minta: ParamBuat;
          let sepatutnya: { ralat: string; param?: { had: number } };

          const { p, sumberId } = await sediakan(d);
          const asas = paramBuat(p, p.stafId, sumberId, dasar);

          switch (pelanggaran) {
            case "panjangMaks": {
              const panjang = rancangTanpaHad(d, bilMaks + 1);
              fc.pre(panjang !== null);
              if (panjang === null) return;
              minta = paramBuat(p, p.stafId, sumberId, panjang);
              sepatutnya = { ralat: "ralat.tempah.panjangMaks", param: { had: tetapan.panjangMaksMinit } };
              break;
            }
            case "hariKeHadapan": {
              const tarikh = tambahHari(d.hari0, tetapan.hariKeHadapan + 1 + (d.anjak % 5));
              fc.pre(tanpaUbahJam(tarikh, 0, dasar.tamatMinit, d.zon));
              minta = { ...asas, tarikh };
              sepatutnya = { ralat: "ralat.tempah.hariKeHadapan", param: { had: tetapan.hariKeHadapan } };
              break;
            }
            case "masaLepas": {
              const mula = tempatanKeUtc(asas.tarikh, asas.mulaSlot, d.zon);
              fc.pre(mula !== null);
              if (mula === null) return;
              minta = { ...asas, sekarang: new Date(mula + lebihMs) };
              sepatutnya = { ralat: "ralat.tempah.masaLepas" };
              break;
            }
            case "sempadanSlot": {
              const anjak = 1 + (d.anjak % (slot - 1));
              minta = varian
                ? { ...asas, mulaSlot: asas.mulaSlot + anjak }
                : { ...asas, tamatSlot: asas.tamatSlot - anjak };
              sepatutnya = { ralat: "ralat.tempah.sempadanSlot" };
              break;
            }
            case "julatSongsang": {
              minta = { ...asas, tamatSlot: asas.mulaSlot - (varian ? 0 : d.anjak % slot) };
              sepatutnya = { ralat: "ralat.tempah.julatSongsang" };
              break;
            }
            case "luarWaktuOperasi": {
              minta = varian ? { ...asas, tamatSlot: 24 * 60 } : { ...asas, mulaSlot: -slot };
              // `buatTempahan` refuses a range across a clock change (or ending in a nonexistent local time) with
              // `masaTidakSah` before it checks the opening hours, so the widened range must have neither.
              fc.pre(tanpaUbahJam(asas.tarikh, minta.mulaSlot, minta.tamatSlot, d.zon));
              sepatutnya = { ralat: "ralat.tempah.luarWaktuOperasi" };
              break;
            }
          }

          const hasil = await buatTempahan(db, minta);
          expect(hasil.ok).toBe(false);
          if (hasil.ok) return;
          expect(hasil.ralat).toBe(sepatutnya.ralat);
          expect(hasil.param).toEqual(sepatutnya.param);
          expect(await bilTempahan(db, p.organisasiId)).toBe(0);
          expect(await barisAudit(db, p.organisasiId)).toHaveLength(0);
        },
      ),
      { numRuns: 60 },
    );
  });

  // Regression for the counterexample of seed -122911645. The widened range crosses the UK clock change of
  // 2027-10-31, so the service answers `masaTidakSah` (julatTanpaUbahJam) before the opening-hours check.
  // The other cases stay inside the planned range [0, tamat] (already clock-change free) or reuse it, so they need no guard.
  it("seed -122911645: a widened range across a clock change is masaTidakSah, and the generator no longer builds it", async () => {
    const d: Dasar = {
      zon: "Europe/London",
      hari0: "2027-10-13",
      anjak: 342,
      tetapan: {
        panjangSlotMinit: 10,
        panjangMaksMinit: 10,
        hariKeHadapan: 107,
        perluKelulusan: false,
        jenisSumber: [{ kunci: "a", label: { ms: "a", en: "a" } }],
      },
      julat: { mulaIdx: 0, bilSlot: 1 },
    };
    const dasar = rancang(d);
    expect(dasar).not.toBeNull();
    if (dasar === null) return;
    expect(dasar.tarikh).toBe("2027-10-31");
    const { p, sumberId } = await sediakan(d);
    const asas = paramBuat(p, p.stafId, sumberId, dasar);

    const hasil = await buatTempahan(db, { ...asas, tamatSlot: 24 * 60 });
    expect(hasil).toMatchObject({ ok: false, ralat: "ralat.tempah.masaTidakSah" });
    expect(await bilTempahan(db, p.organisasiId)).toBe(0);
    expect(await barisAudit(db, p.organisasiId)).toHaveLength(0);

    expect(tanpaUbahJam(asas.tarikh, asas.mulaSlot, 24 * 60, "Europe/London")).toBe(false);
  });
});
