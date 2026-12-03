// Reset (demo task 9, D6). Validates demo R7. App parts and the seed are fakes: the seed only makes sure the two
// template organisations exist. The templates are NOT in `demo_templat` at the start, so the test also shows that the
// reset writes those rows once and never rewrites them.

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import { audit, demoHad, demoOrganisasi, demoTemplat, organisasi } from "../db/skema";
import { buatOrganisasi, buatPenggunaDanAhli, dbUjian } from "../db/ujian";
import { setSemulaDemo } from "./setSemula";
import { bahagianUji, buatTenanUji, tambahLogin, tebukTeras } from "./ujian";

const MS_JAM = 3_600_000;
const T0 = Date.UTC(2030, 0, 7, 6, 0, 0);
const MASA_HAD = 60_000;
const templatTeras = [
  { aplikasi: "a1", slug: "templat-a1" },
  { aplikasi: "a2", slug: "templat-a2" },
];
const bahagian = [bahagianUji("a1"), bahagianUji("a2")];

let db: Db;

/** Idempotent fake seed: both template organisations (the first with one member) and nothing else. */
async function semaiPalsu(d: Db): Promise<void> {
  for (const t of templatTeras) {
    const ada = await d.select().from(organisasi).where(eq(organisasi.slug, t.slug));
    if (ada.length === 0) await buatOrganisasi(d, t.slug, t.slug);
  }
}

async function tanpaAudit(d: Db) {
  const { audit: _, ...baki } = await tebukTeras(d);
  return baki;
}

beforeEach(async () => {
  db = await dbUjian();
  await semaiPalsu(db);
  await buatPenggunaDanAhli(db, "templat-a1", "ahli-templat", "pentadbir");
  await buatOrganisasi(db, "bukan-demo", "uji-abcdefghijklmnopqrst");
  await buatPenggunaDanAhli(db, "bukan-demo", "pengguna-bukan-demo", "staf");
  await tambahLogin(db, "pengguna-bukan-demo");
  // Demo tenants of both apps, live and expired, cloned from the template of app a1 (which has a member).
  const [asal] = await db.select().from(organisasi).where(eq(organisasi.slug, "templat-a1"));
  const templat = { organisasiId: asal?.id ?? "", slug: "templat-a1", disemaiPada: T0 };
  let benih = 1;
  for (const [i, b] of [bahagian[0], bahagian[0], bahagian[1]].entries()) {
    await buatTenanUji(db, {
      templat,
      bahagian: b ?? bahagianUji("x"),
      sekarang: T0,
      tamat: T0 + (i % 2 === 0 ? 1 : 100) * MS_JAM,
      benih: benih++,
    });
  }
  await db.insert(demoHad).values({ kunci: "k", tetingkap: 1, bil: 2 });
}, MASA_HAD);

const jalan = (sekarang: number) => setSemulaDemo(db, { bahagian, sekarang, semai: semaiPalsu, templat: templatTeras });

describe("setSemulaDemo (D6)", { timeout: MASA_HAD }, () => {
  it("removes every demo tenant and counter, writes each template row once, and leaves normal data alone", async () => {
    const sebelum = await tebukTeras(db);

    const hasil = await jalan(T0 + 5);

    expect(hasil).toEqual({
      bil: 3,
      ikutAplikasi: { a1: 2, a2: 1 },
      ikutTemplat: { a1: 2, a2: 1 },
      tertinggal: 0,
    });
    const selepas = await tebukTeras(db);
    expect(selepas.demoOrganisasi).toEqual([]);
    expect(selepas.demoPengguna).toEqual([]);
    expect(selepas.demoHad).toEqual([]);
    expect(selepas.demoTemplat?.map((t) => [t.aplikasi, t.disemai_pada]).sort()).toEqual([
      ["a1", T0 + 5],
      ["a2", T0 + 5],
    ]);
    // Normal organisation, its member, session and account, and both templates with their member are unchanged.
    const bukanDemo = (b: Record<string, unknown>) => ["bukan-demo", "templat-a1", "templat-a2"].includes(String(b.id));
    expect(selepas.organisasi).toEqual((sebelum.organisasi ?? []).filter((o) => bukanDemo(o)));
    expect(selepas.ahli?.filter((a) => a.pengguna_id === "pengguna-bukan-demo")).toHaveLength(1);
    expect(selepas.sesi?.filter((s) => s.userId === "pengguna-bukan-demo")).toHaveLength(1);
    expect(selepas.akaun?.filter((s) => s.userId === "pengguna-bukan-demo")).toHaveLength(1);
    expect(selepas.pengguna?.map((p) => p.id).sort()).toEqual(["ahli-templat", "pengguna-bukan-demo"]);
  });

  it("run once and run twice leave equal tables (audit aside) and the second run removes nothing", async () => {
    await jalan(T0 + 5);
    const satu = await tanpaAudit(db);
    const hasil2 = await jalan(T0 + 999 * MS_JAM);
    expect(hasil2.bil).toBe(0);
    expect(await tanpaAudit(db)).toEqual(satu); // includes demo_templat: the seed instant of run 1 is kept
  });

  it("appends one demo.setSemula per template organisation and run, with the tenant count of that app", async () => {
    await jalan(T0 + 5);
    await jalan(T0 + 6);
    const baris = (await db.select().from(audit)).filter((a) => a.tindakan === "demo.setSemula");
    const ikut = (slug: string) => {
      const org = baris.filter((a) => a.sasaran === `demo:${slug}`);
      return org.map((a) => a.butiran);
    };
    expect(ikut("a1")).toEqual([{ bilTenan: 2 }, { bilTenan: 0 }]);
    expect(ikut("a2")).toEqual([{ bilTenan: 1 }, { bilTenan: 0 }]);
    expect(baris.every((a) => a.aktor_id === null)).toBe(true);
    const orgA2 = (await db.select().from(organisasi).where(eq(organisasi.slug, "templat-a2")))[0];
    expect(baris.filter((a) => a.sasaran === "demo:a2").every((a) => a.organisasi_id === orgA2?.id)).toBe(true);
  });

  it("gives the seed the instant of each template row: disemai_pada when the row exists, otherwise the reset's sekarang", async () => {
    const lihat: Record<string, number>[] = [];
    const semai = async (d: Db, saat: (aplikasi: string) => number, sekarang: number) => {
      lihat.push({ a1: saat("a1"), a2: saat("a2"), sekarang });
      await semaiPalsu(d);
    };
    // First run: no template rows yet, so both apps seed at the reset instant, and that instant is stored.
    await setSemulaDemo(db, { bahagian, sekarang: T0 + 5, semai, templat: templatTeras });
    expect(lihat[0]).toEqual({ a1: T0 + 5, a2: T0 + 5, sekarang: T0 + 5 });
    // One app's row is moved to an older instant: only that app seeds at it; the row itself is never rewritten.
    await db
      .update(demoTemplat)
      .set({ disemai_pada: T0 - MS_JAM })
      .where(eq(demoTemplat.aplikasi, "a1"));
    await setSemulaDemo(db, { bahagian, sekarang: T0 + 999 * MS_JAM, semai, templat: templatTeras });
    // The seed always receives the reset's own instant too (Hadir seeds at it, whatever its template row says).
    expect(lihat[1]).toEqual({ a1: T0 - MS_JAM, a2: T0 + 5, sekarang: T0 + 999 * MS_JAM });
    const baris = await db.select().from(demoTemplat);
    expect(baris.map((t) => [t.aplikasi, t.disemai_pada]).sort()).toEqual([
      ["a1", T0 - MS_JAM],
      ["a2", T0 + 5],
    ]);
  });

  it("writes one demo_templat row for each template an app owns, and sweeps tenants of every one of them", async () => {
    const lain = { aplikasi: "a1-lain", slug: "templat-a1-lain" };
    const bahagianLain = [
      { ...(bahagian[0] ?? bahagianUji("a1")), templat: [lain.aplikasi] },
      bahagian[1] ?? bahagianUji("a2"),
    ];
    const semai = async (d: Db) => {
      await semaiPalsu(d);
      if ((await d.select().from(organisasi).where(eq(organisasi.slug, lain.slug))).length === 0) {
        await buatOrganisasi(d, lain.slug, lain.slug);
      }
    };
    const [asal] = await db.select().from(organisasi).where(eq(organisasi.slug, "templat-a1"));
    await buatTenanUji(db, {
      templat: { organisasiId: asal?.id ?? "", slug: "templat-a1", disemaiPada: T0 },
      bahagian: bahagianLain[0] ?? bahagianUji("a1"),
      sekarang: T0,
      tamat: T0 + 100 * MS_JAM,
      benih: 50,
      kunciTemplat: lain.aplikasi,
    });

    const hasil = await setSemulaDemo(db, {
      bahagian: bahagianLain,
      sekarang: T0 + 5,
      semai,
      templat: [...templatTeras, lain],
    });

    expect(hasil.ikutTemplat).toEqual({ a1: 2, "a1-lain": 1, a2: 1 });
    expect(await db.select().from(demoOrganisasi)).toEqual([]);
    const barisTemplat = await db.select().from(demoTemplat);
    expect(barisTemplat.map((t) => t.aplikasi).sort()).toEqual(["a1", "a1-lain", "a2"]);
    const baris = (await db.select().from(audit)).filter((a) => a.tindakan === "demo.setSemula");
    expect(baris.filter((a) => a.sasaran === "demo:a1-lain").map((a) => a.butiran)).toEqual([{ bilTenan: 1 }]);
  });

  it("refuses a reset when an app owns a template that is not in the template list, before it deletes anything", async () => {
    const sebelum = await tebukTeras(db);
    await expect(
      setSemulaDemo(db, {
        bahagian: [{ ...(bahagian[0] ?? bahagianUji("a1")), templat: ["hilang"] }],
        sekarang: T0,
        semai: semaiPalsu,
        templat: templatTeras,
      }),
    ).rejects.toThrow(/template "hilang" of "a1" is not in the template list/);
    expect(await tebukTeras(db)).toEqual(sebelum);
  });

  it("throws a plain error when a template organisation is missing after the seed", async () => {
    await expect(
      setSemulaDemo(db, {
        bahagian,
        sekarang: T0,
        semai: async () => {},
        templat: [{ aplikasi: "a3", slug: "tiada" }],
      }),
    ).rejects.toThrow(/template organisation of "a3" is missing/);
  });

  it("runs the injected seed exactly once, after the sweep and before the template rows are written", async () => {
    const urutan: string[] = [];
    await setSemulaDemo(db, {
      bahagian,
      sekarang: T0,
      semai: async (d) => {
        urutan.push(`tenan:${(await db.select().from(demoOrganisasi)).length}`);
        urutan.push(`templat:${(await db.select().from(demoTemplat)).length}`);
        await semaiPalsu(d);
      },
      templat: templatTeras,
    });
    expect(urutan).toEqual(["tenan:0", "templat:0"]);
    expect(await db.select().from(demoTemplat)).toHaveLength(2);
  });
});
