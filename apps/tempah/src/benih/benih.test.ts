// Tests of the Tempah demo seed (R1, R2). The organisation and users are fixtures; the seed data is the real benih.json
// with the fixture e-mail addresses. Limits that the seed depends on (approval on) are written into the fixture, not assumed.

import { hariMingguTarikh, tambahHari } from "@rangka/teras";
import { bacaTetapan, type Db } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli, tulisTetapanOrg } from "@rangka/teras/ujian";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import terasMentah from "../../../../packages/teras/benih.json" with { type: "json" };
import benihMentah from "../../benih.json" with { type: "json" };
import hantuMentah from "../../benih-rumah-hantu.json" with { type: "json" };
import { semuaStatus, sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { bacaTetapanTempah } from "../servis/tetapan";
import { tetapanOrgContoh, tetapanTempahContoh, tulisTetapanTempahMentah } from "../ujian/fixture";
import { barisAudit } from "../ujian/servis";
import { type BenihTempah, hariBukaKe, semaiTempah, skemaBenihTempah } from "./benih";

const ORG_ID = "org-benih";
const SEKARANG = new Date(Date.UTC(2030, 0, 7, 6, 0, 0)); // a Monday, 14:00 local in the default zone

const asal = skemaBenihTempah.parse(benihMentah);
const data: BenihTempah = {
  ...asal,
  pengguna: { pentadbir: "pentadbir-benih@contoh.test", staf: "staf-benih@contoh.test" },
};

async function sediakan(pilihan: { pengguna?: boolean; organisasi?: boolean } = {}): Promise<Db> {
  const db = await dbUjianTempah();
  if (pilihan.organisasi === false) return db;
  await buatOrganisasi(db, ORG_ID, data.organisasi);
  await tulisTetapanOrg(db, ORG_ID, tetapanOrgContoh());
  await tulisTetapanTempahMentah(db, ORG_ID, tetapanTempahContoh({ perluKelulusan: true }));
  if (pilihan.pengguna !== false) {
    await buatPenggunaDanAhli(db, ORG_ID, "pentadbir-benih", "pentadbir");
    await buatPenggunaDanAhli(db, ORG_ID, "staf-benih", "staf");
  }
  return db;
}

describe("benih.json", () => {
  it("passes the schema, has 5 to 6 sumber and bookings in all four statuses", () => {
    expect(asal.sumber.length).toBeGreaterThanOrEqual(5);
    expect(asal.sumber.length).toBeLessThanOrEqual(6);
    expect(new Set(asal.tempahan.map((t) => t.status))).toEqual(new Set(semuaStatus));
  });

  it("rejects a tempahan that points at an unknown sumber or ends before it starts", () => {
    const [satu] = asal.tempahan;
    if (satu === undefined) throw new Error("no tempahan in benih.json");
    expect(skemaBenihTempah.safeParse({ ...asal, tempahan: [{ ...satu, sumber: "tiada" }] }).success).toBe(false);
    expect(
      skemaBenihTempah.safeParse({ ...asal, tempahan: [{ ...satu, mula: "10:00", tamat: "09:00" }] }).success,
    ).toBe(false);
  });
});

describe("benih-rumah-hantu.json", () => {
  const hantu = skemaBenihTempah.parse(hantuMentah);
  const org = terasMentah.organisasi.find((o) => o.slug === hantu.organisasi);
  const minit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3, 5));

  it("parses with the schema and has 3 sumber and 9 tempahan, in both statuses that matter for the demo", () => {
    expect(hantu.sumber).toHaveLength(3);
    expect(hantu.tempahan).toHaveLength(9);
    expect(new Set(hantu.tempahan.map((t) => t.status))).toEqual(new Set(["diluluskan", "menunggu"]));
    for (const t of hantu.tempahan) expect(t.hari).toBeLessThanOrEqual(4);
  });

  it("never puts two bookings of one sumber on overlapping times when days 0 and 1 fall on one date", () => {
    // day 0 collapses into day 1 when the first day-0 start has passed, so rows of days 0 and 1 are compared together
    const kumpulan = (a: number, b: number) => hantu.tempahan.filter((t) => t.hari === a || t.hari === b);
    for (const lot of [kumpulan(0, 1), ...[2, 3, 4].map((h) => kumpulan(h, h))]) {
      for (const a of lot) {
        for (const b of lot) {
          if (a !== b && a.sumber === b.sumber) {
            expect(minit(a.mula) < minit(b.tamat) && minit(b.mula) < minit(a.tamat)).toBe(false);
          }
        }
      }
    }
  });

  it("names an organisation of the teras seed whose members include its pentadbir and staf", () => {
    expect(org).toBeDefined();
    const ahli = new Map((org?.ahli ?? []).map((a) => [a.emel, a.peranan]));
    expect(ahli.get(hantu.pengguna.pentadbir)).toBe("pentadbir");
    expect(ahli.get(hantu.pengguna.staf)).toBe("staf");
  });

  it("books only inside the opening hours of that organisation", () => {
    const waktu = Object.values(org?.tetapan.waktuOperasi ?? {}).filter((w) => w !== null);
    expect(waktu.length).toBeGreaterThan(0);
    const buka = Math.max(...waktu.map((w) => minit(w.buka)));
    const tutup = Math.min(...waktu.map((w) => minit(w.tutup)));
    for (const t of hantu.tempahan) {
      expect(minit(t.mula)).toBeGreaterThanOrEqual(buka);
      expect(minit(t.tamat)).toBeLessThanOrEqual(tutup);
    }
  });
});

describe("semaiTempah", { timeout: 60_000 }, () => {
  it("creates the sumber and tempahan through the services, with audit entries", async () => {
    const db = await sediakan();
    const hasil = await semaiTempah(db, data, SEKARANG);
    expect(hasil).toEqual({ sumber: data.sumber.length, tempahan: data.tempahan.length });

    const status = (await db.select({ status: tempahan.status }).from(tempahan)).map((r) => r.status);
    expect(new Set(status)).toEqual(new Set(semuaStatus));

    const audit = await barisAudit(db, ORG_ID);
    expect(audit.filter((a) => a.tindakan === "sumber.cipta")).toHaveLength(data.sumber.length);
    expect(audit.filter((a) => a.tindakan === "tempahan.cipta")).toHaveLength(data.tempahan.length);
  });

  it("adds nothing on a second run, even on a later day", async () => {
    const db = await sediakan();
    await semaiTempah(db, data, SEKARANG);
    const sebelum = {
      sumber: (await db.select().from(sumber)).length,
      tempahan: await db.select().from(tempahan),
      audit: (await barisAudit(db, ORG_ID)).length,
    };

    const lagi = await semaiTempah(db, data, SEKARANG);
    const kemudian = await semaiTempah(db, data, new Date(SEKARANG.getTime() + 3 * 86_400_000));
    expect(lagi).toEqual({ sumber: 0, tempahan: 0 });
    expect(kemudian).toEqual({ sumber: 0, tempahan: 0 });
    expect((await db.select().from(sumber)).length).toBe(sebelum.sumber);
    expect(await db.select().from(tempahan)).toEqual(sebelum.tempahan);
    expect((await barisAudit(db, ORG_ID)).length).toBe(sebelum.audit);
  });

  it("leaves no two blocking tempahan of one sumber overlapping, whatever day it runs on", async () => {
    for (let hari = 0; hari < 7; hari++) {
      const db = await sediakan();
      const sekarang = new Date(SEKARANG.getTime() + hari * 86_400_000);
      await semaiTempah(db, data, sekarang);

      const baris = (await db.select().from(tempahan)).filter(
        (r) => r.status === "menunggu" || r.status === "diluluskan",
      );
      expect(baris.length).toBeGreaterThan(0);
      for (const a of baris) {
        for (const b of baris) {
          if (a.id !== b.id && a.sumber_id === b.sumber_id) {
            expect(a.mula < b.tamat && b.mula < a.tamat).toBe(false);
          }
        }
      }
    }
  });

  it("books only in the future, on open days of the organisation", async () => {
    for (let hari = 0; hari < 7; hari++) {
      const db = await sediakan();
      const sekarang = new Date(SEKARANG.getTime() + hari * 86_400_000);
      await semaiTempah(db, data, sekarang);
      const { zonMasa, waktuOperasi } = await bacaTetapan(db, ORG_ID);
      for (const r of await db.select().from(tempahan)) {
        expect(r.mula).toBeGreaterThan(sekarang.getTime());
        const tarikh = new Intl.DateTimeFormat("en-CA", { timeZone: zonMasa }).format(r.mula);
        expect(waktuOperasi[hariMingguTarikh(tarikh)]).not.toBeNull();
      }
    }
  });

  it("uses only sumber types that exist in the organisation's Tempah settings", async () => {
    const db = await sediakan();
    await semaiTempah(db, data, SEKARANG);
    const kunci = (await bacaTetapanTempah(db, ORG_ID)).jenisSumber.map((j) => j.kunci);
    const baris = await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID));
    expect(baris.length).toBeGreaterThan(0);
    for (const s of baris) expect(kunci).toContain(s.jenis);
    expect(new Set(baris.map((s) => s.jenis)).size).toBeGreaterThan(1);
  });

  it("keeps the reason of every rejected tempahan", async () => {
    const db = await sediakan();
    await semaiTempah(db, data, SEKARANG);
    const ditolak = await db
      .select()
      .from(tempahan)
      .where(and(eq(tempahan.organisasi_id, ORG_ID), eq(tempahan.status, "ditolak")));
    expect(ditolak.length).toBeGreaterThan(0);
    for (const r of ditolak) expect(r.sebab_tolak).not.toBeNull();
  });

  it("refuses a missing organisation with a message that names it and the teras seed", async () => {
    const db = await sediakan({ organisasi: false });
    await expect(semaiTempah(db, data, SEKARANG)).rejects.toThrow(new RegExp(`${data.organisasi}.*benih teras`));
    expect(await db.select().from(sumber)).toHaveLength(0);
  });

  it("refuses missing users with a message that names the e-mail and the teras seed", async () => {
    const db = await sediakan({ pengguna: false });
    await expect(semaiTempah(db, data, SEKARANG)).rejects.toThrow(
      new RegExp(`${data.pengguna.pentadbir}.*benih teras`),
    );
    expect(await db.select().from(sumber)).toHaveLength(0);
  });
});

describe("day 0 of benih.json", () => {
  const nol = asal.tempahan.filter((t) => t.hari === 0);

  it("has day-0 rows: one approved, one pending, and one owned by each demo role", () => {
    expect(nol.length).toBeGreaterThanOrEqual(3);
    expect(nol.some((t) => t.status === "diluluskan")).toBe(true);
    expect(nol.some((t) => t.status === "menunggu")).toBe(true);
    expect(new Set(nol.map((t) => t.oleh))).toEqual(new Set(["pentadbir", "staf"]));
  });

  it("keeps day-0 rows apart from every day-1 row (other sumber, or times that do not overlap)", () => {
    const satu = asal.tempahan.filter((t) => t.hari === 1);
    for (const a of nol) {
      for (const b of satu) {
        if (a.sumber === b.sumber) expect(a.mula < b.tamat && b.mula < a.tamat).toBe(false);
      }
    }
  });

  it("accepts hari 0 and rejects a negative or fractional hari", () => {
    const [satu] = asal.tempahan;
    if (satu === undefined) throw new Error("no tempahan in benih.json");
    for (const [hari, sah] of [
      [0, true],
      [-1, false],
      [0.5, false],
    ] as const) {
      expect(skemaBenihTempah.safeParse({ ...asal, tempahan: [{ ...satu, hari }] }).success).toBe(sah);
    }
  });
});

describe("hariBukaKe(0, …)", () => {
  const MULA_AWAL = 8 * 60;
  const waktu = (() => {
    const hasil: Record<string, { buka: string; tutup: string } | null> = {};
    for (let i = 0; i < 7; i++) {
      hasil[hariMingguTarikh(tambahHari("2030-01-07", i))] = i < 5 ? { buka: "07:00", tutup: "17:00" } : null;
    }
    return hasil as Parameters<typeof hariBukaKe>[3];
  })();
  const ZON = "Asia/Kuala_Lumpur";
  const di = (tarikh: string, jam: number) => new Date(Date.parse(`${tarikh}T00:00:00+08:00`) + jam * 3_600_000);

  it("is today when today is open and the earliest day-0 start is still ahead", () => {
    expect(hariBukaKe(0, di("2030-01-08", 5), ZON, waktu, MULA_AWAL)).toBe("2030-01-08");
    expect(hariBukaKe(0, di("2030-01-08", 5), ZON, waktu)).toBe("2030-01-08");
  });

  it("is the next open date when the earliest day-0 start has passed (or is this very instant)", () => {
    expect(hariBukaKe(0, di("2030-01-08", 9), ZON, waktu, MULA_AWAL)).toBe("2030-01-09");
    expect(hariBukaKe(0, di("2030-01-08", 8), ZON, waktu, MULA_AWAL)).toBe("2030-01-09");
    // without the start time there is nothing to compare, so today stays
    expect(hariBukaKe(0, di("2030-01-08", 9), ZON, waktu)).toBe("2030-01-08");
  });

  it("is the next open date on a closed day, and then equals day 1", () => {
    const sabtu = di("2030-01-12", 5);
    expect(hariBukaKe(0, sabtu, ZON, waktu, MULA_AWAL)).toBe("2030-01-14");
    expect(hariBukaKe(0, sabtu, ZON, waktu, MULA_AWAL)).toBe(hariBukaKe(1, sabtu, ZON, waktu));
    expect(hariBukaKe(0, di("2030-01-11", 15), ZON, waktu, MULA_AWAL)).toBe("2030-01-14");
  });

  it("leaves n >= 1 as before: the n-th open day after today", () => {
    expect(hariBukaKe(1, di("2030-01-08", 9), ZON, waktu)).toBe("2030-01-09");
    expect(hariBukaKe(3, di("2030-01-10", 9), ZON, waktu)).toBe("2030-01-15");
  });
});

describe("semaiTempah: day 0", { timeout: 60_000 }, () => {
  const bilNol = asal.tempahan.filter((t) => t.hari === 0).length;
  const tarikhLokal = (zon: string, t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: zon }).format(t);

  async function tarikhNol(sekarang: Date): Promise<{ db: Db; tarikh: string[] }> {
    const db = await sediakan();
    await semaiTempah(db, data, sekarang);
    const { zonMasa } = await bacaTetapan(db, ORG_ID);
    const ikutTajuk = new Map(asal.tempahan.map((t) => [t.tajuk, t.hari]));
    const baris = (await db.select().from(tempahan)).filter((r) => ikutTajuk.get(r.tajuk ?? "") === 0);
    return { db, tarikh: baris.map((r) => tarikhLokal(zonMasa, r.mula)) };
  }

  it("puts every day-0 row on the seed date when the day-0 slots are still ahead", async () => {
    const pagi = new Date(Date.UTC(2030, 0, 6, 21, 0, 0)); // Monday 05:00 local, before the first day-0 slot
    const { db, tarikh } = await tarikhNol(pagi);
    const { zonMasa, waktuOperasi } = await bacaTetapan(db, ORG_ID);
    const hariIni = tarikhLokal(zonMasa, pagi.getTime());
    expect(tarikh).toHaveLength(bilNol);
    expect(new Set(tarikh).size).toBe(1);
    expect(waktuOperasi[hariMingguTarikh(hariIni)]).not.toBeNull();
    expect(tarikh[0]).toBe(hariIni);
  });

  // A booking cannot start in the past, so a seed run after the first day-0 start moves day 0 to the next open date.
  it("moves day 0 to a later open date when its slots have already started at the seed instant", async () => {
    const { db, tarikh } = await tarikhNol(SEKARANG); // Monday 14:00 local, after every day-0 start
    const { zonMasa } = await bacaTetapan(db, ORG_ID);
    expect(tarikh).toHaveLength(bilNol);
    expect(new Set(tarikh).size).toBe(1);
    expect((tarikh[0] ?? "") > tarikhLokal(zonMasa, SEKARANG.getTime())).toBe(true);
  });

  it("never lets day 0 overlap day 1 when both fall on the same date, whatever weekday it is seeded on", async () => {
    for (let i = 0; i < 7; i++) {
      const db = await sediakan();
      await semaiTempah(db, data, new Date(Date.UTC(2030, 0, 6, 21, 0, 0) + i * 86_400_000));
      const baris = (await db.select().from(tempahan)).filter(
        (r) => r.status === "menunggu" || r.status === "diluluskan",
      );
      for (const a of baris) {
        for (const b of baris) {
          if (a.id !== b.id && a.sumber_id === b.sumber_id) expect(a.mula < b.tamat && b.mula < a.tamat).toBe(false);
        }
      }
    }
  });
});
