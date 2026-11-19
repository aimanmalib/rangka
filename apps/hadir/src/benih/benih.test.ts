// Tests of the Hadir demo seed (R1, R2, R5; P6). Expectations are derived from the data object passed in.
// No default number of the Hadir settings is asserted.

import type { Db } from "@rangka/teras/pelayan";
import { skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { kehadiran, kodTetingkap, sesiHadir } from "../db/skema";
import { indeksTetingkap } from "../domain/tetingkap";
import { pastikanKod } from "../servis/kod";
import { keadaanSesi } from "../servis/sesiTutup";
import {
  acakRekod,
  bilBaris,
  data,
  emel,
  jangkaanEmel,
  ORG_ID,
  peranEmel,
  SEKARANG,
  SLUG,
  sediakan,
} from "./bantuBenih";
import { type BenihHadir, semaiHadir } from "./benih";

async function sesiOrg(db: Db) {
  return db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, ORG_ID));
}

describe("semaiHadir", { timeout: 60_000 }, () => {
  it("creates the sesi and check-ins of the data and nothing else", async () => {
    const db = await sediakan();
    const hasil = await semaiHadir(db, data, SEKARANG, acakRekod().acak);
    expect(hasil).toEqual({ sesi: data.sesi.length, kehadiran: data.sesi.flatMap((s) => s.hadir).length });
    expect(await bilBaris(db)).toMatchObject({ sesi: hasil.sesi, kehadiran: hasil.kehadiran });
  });

  it("a second run adds nothing", async () => {
    const db = await sediakan();
    const { acak } = acakRekod();
    await semaiHadir(db, data, SEKARANG, acak);
    const sebelum = await bilBaris(db);
    expect(await semaiHadir(db, data, SEKARANG + 5 * 60_000, acak)).toEqual({ sesi: 0, kehadiran: 0 });
    expect(await bilBaris(db)).toEqual(sebelum);
  });

  it("leaves an existing sesi untouched: no reopen, no new check-ins", async () => {
    const db = await sediakan();
    const { acak } = acakRekod();
    await semaiHadir(db, data, SEKARANG, acak);
    const sebelum = await db.select().from(kehadiran);
    const lebih: BenihHadir = {
      ...data,
      sesi: data.sesi.map((s, i) =>
        i === 0 ? { ...s, hadir: [...s.hadir, { emel: emel("p5"), minitSelepasMula: 5 }] } : s,
      ),
    };
    expect(await semaiHadir(db, lebih, SEKARANG, acak)).toEqual({ sesi: 0, kehadiran: 0 });
    expect(await db.select().from(kehadiran)).toEqual(sebelum);
  });

  it("no person is counted twice in one sesi", async () => {
    const db = await sediakan();
    await semaiHadir(db, data, SEKARANG, acakRekod().acak);
    const kunci = (await db.select().from(kehadiran)).map((b) => `${b.sesi_id}|${b.pengguna_id}`);
    expect(new Set(kunci).size).toBe(kunci.length);
  });

  it("the open sesi has a valid kod of the configured length at the injected time", async () => {
    const db = await sediakan();
    const { acak } = acakRekod();
    await semaiHadir(db, data, SEKARANG, acak);
    const terbuka = data.sesi.find((s) => !s.ditutup);
    const [sesi] = await db
      .select()
      .from(sesiHadir)
      .where(and(eq(sesiHadir.organisasi_id, ORG_ID), eq(sesiHadir.tajuk, terbuka?.tajuk ?? "")));
    if (sesi === undefined) throw new Error("open sesi not seeded");
    expect(keadaanSesi(sesi, SEKARANG)).toEqual({ jenis: "dibuka" });

    const n = indeksTetingkap(sesi.mula, sesi.saat_putaran, SEKARANG);
    if (n === null) throw new Error("sesi not started");
    const kod = await db.transaction((tx) => pastikanKod(tx, sesi, n, acak, SEKARANG));
    expect(kod).toMatch(/^\d+$/);
    expect(kod).toHaveLength(sesi.panjang_kod);
  });

  it("closes exactly the closed sesi, erases their codes, and marks the extra as not expected", async () => {
    const db = await sediakan();
    await semaiHadir(db, data, SEKARANG, acakRekod().acak);
    const sesi = await sesiOrg(db);
    for (const s of data.sesi) {
      const baris = sesi.find((r) => r.tajuk === s.tajuk);
      expect(baris?.status).toBe(s.ditutup ? "ditutup" : "dibuka");
      expect(baris?.tamat !== null).toBe(s.ditutup);
    }
    const tutupId = sesi.filter((r) => r.status === "ditutup").map((r) => r.id);
    const kod = await db.select().from(kodTetingkap);
    expect(kod.filter((k) => tutupId.includes(k.sesi_id))).toEqual([]);

    const idKeEmel = new Map((await db.select().from(skema.pengguna)).map((p) => [p.id, p.email]));
    let tambahan = 0;
    for (const s of data.sesi) {
      const jangka = jangkaanEmel(s, peranEmel);
      const baris = sesi.find((r) => r.tajuk === s.tajuk);
      const rows = await db
        .select()
        .from(kehadiran)
        .where(eq(kehadiran.sesi_id, baris?.id ?? ""));
      expect(rows).toHaveLength(s.hadir.length);
      for (const r of rows) {
        expect(r.dijangka).toBe(jangka.has(idKeEmel.get(r.pengguna_id) ?? ""));
        expect(r.manual).toBe(false);
        if (!r.dijangka) tambahan += 1;
      }
    }
    const diharap = data.sesi.flatMap((s) => s.hadir.filter((h) => !jangkaanEmel(s, peranEmel).has(h.emel)));
    expect(diharap.length).toBeGreaterThan(0);
    expect(tambahan).toBe(diharap.length);
  });

  it("fails clearly when the organisation or a member is missing", async () => {
    const tanpaOrg = await sediakan({ tanpaOrg: true });
    await expect(semaiHadir(tanpaOrg, data, SEKARANG)).rejects.toThrow(`organisation ${SLUG} not found`);

    const tanpaP4 = await sediakan({ tanpa: "p4" });
    await expect(semaiHadir(tanpaP4, data, SEKARANG)).rejects.toThrow(emel("p4"));
    expect(await bilBaris(tanpaP4)).toEqual({ sesi: 0, kehadiran: 0, jangkaan: 0 });
  });

  it("names the sesi in a refusal and has drawn no kod by then", async () => {
    const db = await sediakan();
    const { acak, dihasilkan } = acakRekod();
    const salah: BenihHadir = { ...data, sesi: data.sesi.map((s) => ({ ...s, jenis: "tiada-jenis-ini" })) };
    await expect(semaiHadir(db, salah, SEKARANG, acak)).rejects.toThrow(data.sesi[0]?.tajuk ?? "");
    expect(dihasilkan).toEqual([]);
  });

  it("neither the result nor the audit log holds a kod", async () => {
    const db = await sediakan();
    const { acak, dihasilkan } = acakRekod();
    const hasil = await semaiHadir(db, data, SEKARANG, acak);
    expect(Object.keys(hasil).sort()).toEqual(["kehadiran", "sesi"]);

    const panjang = (await sesiOrg(db))[0]?.panjang_kod ?? 0;
    const kod = new Set(dihasilkan.map((n) => String(n).padStart(panjang, "0")));
    expect(kod.size).toBeGreaterThan(0);

    const audit = await db.select().from(skema.audit).where(eq(skema.audit.organisasi_id, ORG_ID));
    expect(audit.length).toBeGreaterThan(0);
    for (const a of audit) {
      const butiran = a.butiran ?? {};
      expect(Object.keys(butiran)).not.toContain("kod");
      for (const s of [a.sasaran, a.tindakan, ...Object.values(butiran).map(String)]) expect(kod.has(s)).toBe(false);
    }
  });
});
