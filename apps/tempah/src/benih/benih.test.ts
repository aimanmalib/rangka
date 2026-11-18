// Tests of the Tempah demo seed (R1, R2). The organisation and users are fixtures; the seed data is the real benih.json
// with the fixture e-mail addresses. Limits that the seed depends on (approval on) are written into the fixture, not assumed.

import { bacaTetapan, type Db } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli, tulisTetapanOrg } from "@rangka/teras/ujian";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import benihMentah from "../../benih.json" with { type: "json" };
import { semuaStatus, sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { hariMingguTarikh } from "../domain/waktu";
import { bacaTetapanTempah } from "../servis/tetapan";
import { tetapanOrgContoh, tetapanTempahContoh, tulisTetapanTempahMentah } from "../ujian/fixture";
import { barisAudit } from "../ujian/servis";
import { type BenihTempah, semaiTempah, skemaBenihTempah } from "./benih";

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
