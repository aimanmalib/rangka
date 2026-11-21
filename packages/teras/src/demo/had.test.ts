// Unit tests of the demo rate limit and cap (demo R5, task 11). Limits are the tests' own small values.

import { describe, expect, it } from "vitest";
import { demoOrganisasi } from "../db/skema";
import { semakHad, semakPenuh } from "./had";
import { kunciHad, minitTinggal, tetingkapHad } from "./hadMurni";
import {
  auditHad,
  barisHad,
  idTemplatHad,
  mulaHad,
  rahsiaHadUjian,
  rahsiaPanjangMinUjian,
  sediaHadUjian,
  tambahTenanHad,
} from "./ujian";

const MS_MINIT = 60_000;
const T0 = Date.UTC(2030, 5, 1, 8, 0, 0);

describe("kunciHad", () => {
  const ip = "203.0.113.7";

  it("is 16 hex characters, repeatable, and not the address", () => {
    const k = kunciHad(rahsiaHadUjian, "tempah", ip);
    expect(k).toMatch(/^[0-9a-f]{16}$/);
    expect(kunciHad(rahsiaHadUjian, "tempah", ip)).toBe(k);
    expect(k).not.toContain(ip);
  });

  it("differs by app, by address and by secret", () => {
    const k = kunciHad(rahsiaHadUjian, "tempah", ip);
    expect(kunciHad(rahsiaHadUjian, "hadir", ip)).not.toBe(k);
    expect(kunciHad(rahsiaHadUjian, "tempah", "203.0.113.8")).not.toBe(k);
    expect(kunciHad(`${rahsiaHadUjian}x`, "tempah", ip)).not.toBe(k);
  });

  it("does not let the app name and the address run together", () => {
    expect(kunciHad(rahsiaHadUjian, "ab", "c")).not.toBe(kunciHad(rahsiaHadUjian, "a", "bc"));
  });

  it("refuses an empty secret", () => {
    expect(() => kunciHad("", "tempah", ip)).toThrow();
  });
});

describe("tetingkapHad and minitTinggal", () => {
  it.each([1, 7, 60])("window of %i minutes: edges", (m) => {
    const lebar = m * MS_MINIT;
    const mula = 5 * lebar;
    expect(tetingkapHad(mula, m)).toBe(5);
    expect(tetingkapHad(mula - 1, m)).toBe(4);
    expect(tetingkapHad(mula + lebar - 1, m)).toBe(5);
    expect(minitTinggal(mula, m)).toBe(m);
    expect(minitTinggal(mula + lebar - 1, m)).toBe(1);
    expect(minitTinggal(mula + lebar - MS_MINIT, m)).toBe(1);
    expect(minitTinggal(mula + lebar - MS_MINIT - 1, m)).toBe(Math.min(2, m));
  });
});

describe("semakHad", () => {
  const had = { permulaan: 3, tetingkapMinit: 10 };

  it("allows N starts, refuses the next with the minutes left, and audits the first refusal only", async () => {
    const db = await sediaHadUjian();
    const sekarang = T0 + 2 * MS_MINIT + 5;
    const hasil = [];
    for (let i = 0; i < had.permulaan + 3; i++) {
      hasil.push(await mulaHad(db, { aplikasi: "tempah", ip: "198.51.100.1", sekarang, had }));
    }
    expect(hasil.slice(0, had.permulaan).every((h) => h.jenis === "ok")).toBe(true);
    for (const h of hasil.slice(had.permulaan)) {
      expect(h).toEqual({ jenis: "had", minit: minitTinggal(sekarang, had.tetingkapMinit) });
    }
    const audit = await auditHad(db);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      organisasi_id: idTemplatHad,
      aktor_id: null,
      sasaran: "demo:tempah",
      butiran: { aplikasi: "tempah" },
    });
    expect((await barisHad(db))[0]?.bil).toBe(had.permulaan + 3);
  });

  it("stores a key, never the address, and the audit holds neither", async () => {
    const db = await sediaHadUjian();
    const ip = "198.51.100.77";
    for (let i = 0; i <= had.permulaan; i++) await mulaHad(db, { aplikasi: "hadir", ip, sekarang: T0, had });
    const kunci = kunciHad(rahsiaHadUjian, "hadir", ip);
    const baris = await barisHad(db);
    expect(JSON.stringify(baris)).not.toContain(ip);
    expect(baris[0]?.kunci).toBe(kunci);
    const audit = JSON.stringify(await auditHad(db));
    expect(audit).not.toContain(ip);
    expect(audit).not.toContain(kunci);
  });

  it("gives another address and the other app their own budget, and a new window starts again", async () => {
    const db = await sediaHadUjian();
    for (let i = 0; i < had.permulaan; i++) {
      await mulaHad(db, { aplikasi: "tempah", ip: "198.51.100.1", sekarang: T0, had });
    }
    expect((await mulaHad(db, { aplikasi: "tempah", ip: "198.51.100.1", sekarang: T0, had })).jenis).toBe("had");
    expect((await mulaHad(db, { aplikasi: "tempah", ip: "198.51.100.2", sekarang: T0, had })).jenis).toBe("ok");
    expect((await mulaHad(db, { aplikasi: "hadir", ip: "198.51.100.1", sekarang: T0, had })).jenis).toBe("ok");
    const depan = T0 + had.tetingkapMinit * MS_MINIT;
    expect((await mulaHad(db, { aplikasi: "tempah", ip: "198.51.100.1", sekarang: depan, had })).jenis).toBe("ok");
  });

  it("throws, without the secret in the message, when the secret is too short", async () => {
    const db = await sediaHadUjian();
    const pendek = "x".repeat(rahsiaPanjangMinUjian - 1);
    const galat = await semakHad(db, {
      rahsia: pendek,
      rahsiaPanjangMin: rahsiaPanjangMinUjian,
      aplikasi: "tempah",
      ip: "198.51.100.1",
      sekarang: T0,
      had,
      templatOrgId: idTemplatHad,
    }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(galat).toBeInstanceOf(Error);
    expect((galat as Error).message).toMatch(/shorter/);
    expect((galat as Error).message).not.toContain(pendek);
    expect(await barisHad(db)).toHaveLength(0);
  });
});

describe("semakPenuh", () => {
  it("counts only the live tenants of the app and answers penuh at the cap", async () => {
    const db = await sediaHadUjian();
    await db.transaction(async (tx) => {
      await tambahTenanHad(tx, { id: "t1", aplikasi: "tempah", dicipta: T0 - 10, tamat: T0 + 1 });
      await tambahTenanHad(tx, { id: "t2", aplikasi: "tempah", dicipta: T0 - 10, tamat: T0 });
      await tambahTenanHad(tx, { id: "t3", aplikasi: "hadir", dicipta: T0 - 10, tamat: T0 + 99 });
    });
    const tanya = (aplikasi: string, bilTenanMaks: number) =>
      db.transaction((tx) => semakPenuh(tx, { aplikasi, sekarang: T0, bilTenanMaks }));
    // tempah: t1 is live (tamat > sekarang), t2 expired exactly now (tamat = sekarang), so one live tenant.
    expect(await tanya("tempah", 1)).toEqual({ jenis: "penuh" });
    expect(await tanya("tempah", 2)).toEqual({ jenis: "ok" });
    expect(await tanya("hadir", 1)).toEqual({ jenis: "penuh" });
    expect(await tanya("lain", 1)).toEqual({ jenis: "ok" });
    expect((await db.select().from(demoOrganisasi)).length).toBe(3);
  });
});
