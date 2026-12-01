// Join the scanned demo sesi (demo R11): `uraiKeSertai`, `cariSertai`, `pilihAhliSertai`.
// Validates J10-a, J10-b and J10-c of the demo design. The template is made by the real seeds; no date of the
// real clock is used (fixed instants), and no title or name that the owner may edit in `benih.json` is asserted.

import { randomUUID } from "node:crypto";
import { lokaliti } from "@rangka/teras";
import { pilihPenggunaDemo, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { cariSertai, pilihAhliSertai, uraiKeSertai } from "./sertai";
import { type FixtureSertai, laluanSesi, SEKARANG_SERTAI, sediaSertai } from "./ujian/sertaiUjian";

const MASA_HAD = 120_000;

describe("uraiKeSertai", () => {
  it.each(lokaliti)("accepts the check-in path (%s) and rebuilds the same path", (l) => {
    const ke = laluanSesi(l, "demo-ab12", "id-9");
    expect(uraiKeSertai(ke)).toEqual({ lokal: l, slug: "demo-ab12", sesiId: "id-9" });
  });

  it.each([
    ["another page of the organisation", "/ms/o/demo-ab12/sesi/id-9"],
    ["the organisation home", "/ms/o/demo-ab12"],
    ["an extra segment", "/ms/o/demo-ab12/hadir/id-9/lagi"],
    ["a trailing slash", "/ms/o/demo-ab12/hadir/id-9/"],
    ["a query", "/ms/o/demo-ab12/hadir/id-9?x=1"],
    ["a fragment", "/ms/o/demo-ab12/hadir/id-9#a"],
    ["a protocol-relative host", "//evil.example/ms/o/demo-ab12/hadir/id-9"],
    ["a backslash host", "/\\evil.example"],
    ["an encoded slash in the slug", "/ms/o/demo%2Fab12/hadir/id-9"],
    ["an encoded slash in the id", "/ms/o/demo-ab12/hadir/id%2F9"],
    ["an unknown locale", "/fr/o/demo-ab12/hadir/id-9"],
    ["a locale in capitals", "/MS/o/demo-ab12/hadir/id-9"],
    ["an absolute URL", "https://evil.example/ms/o/demo-ab12/hadir/id-9"],
    ["a trailing newline", "/ms/o/demo-ab12/hadir/id-9\n"],
    ["an empty slug", "/ms/o//hadir/id-9"],
    ["an empty string", ""],
    ["null", null],
  ] as const)("refuses %s", (_nama, ke) => {
    expect(uraiKeSertai(ke)).toBeNull();
  });

  it("J10-a: every string it accepts round-trips to the same path, and every well-formed path is accepted", () => {
    const aksara = fc.stringMatching(/^[A-Za-z0-9-]{1,20}$/);
    fc.assert(
      fc.property(fc.constantFrom(...lokaliti), aksara, aksara, (l, slug, id) => {
        const ke = laluanSesi(l, slug, id);
        expect(uraiKeSertai(ke)).toEqual({ lokal: l, slug, sesiId: id });
      }),
    );
    // Hostile text: whatever is accepted must be exactly the path rebuilt from its parts.
    const serangan = fc.oneof(
      fc.string({ maxLength: 40 }),
      fc.stringMatching(/^[/\\%.?#a-z0-9-]{0,40}$/),
      fc
        .tuple(fc.constantFrom(...lokaliti), fc.string({ maxLength: 8 }), fc.string({ maxLength: 8 }))
        .map(([l, slug, id]) => `/${l}/o/${slug}/hadir/${id}`),
    );
    fc.assert(
      fc.property(serangan, (ke) => {
        const hasil = uraiKeSertai(ke);
        if (hasil !== null) expect(laluanSesi(hasil.lokal, hasil.slug, hasil.sesiId)).toBe(ke);
      }),
      { numRuns: 500 },
    );
  }, 60_000);
});

describe("cariSertai", { timeout: MASA_HAD }, () => {
  let f: FixtureSertai;
  beforeAll(async () => {
    f = await sediaSertai();
  }, MASA_HAD);

  const cari = (slug: string, sesiId: string, sekarang = SEKARANG_SERTAI) =>
    cariSertai(f.db, { ke: laluanSesi("en", slug, sesiId), sekarang });

  it("finds a live demo copy and its sesi, and rebuilds the path", async () => {
    const hasil = await cari(f.a.slug, f.a.sesiId);
    expect(hasil).toEqual({
      lokal: "en",
      slug: f.a.slug,
      sesiId: f.a.sesiId,
      organisasiId: f.a.organisasiId,
      tamatPada: f.a.tamatPada,
      laluan: laluanSesi("en", f.a.slug, f.a.sesiId),
    });
  });

  it("gives null for a ke that is not a check-in path, even for a live copy", async () => {
    for (const ke of [null, `/en/o/${f.a.slug}`, `${laluanSesi("en", f.a.slug, f.a.sesiId)}?x=1`]) {
      expect(await cariSertai(f.db, { ke, sekarang: SEKARANG_SERTAI })).toBeNull();
    }
  });

  it("gives null for the template organisation", async () => {
    expect(await cari(f.templat.slug, f.templat.sesiId)).toBeNull();
  });

  it("gives null for an ordinary (non-demo) organisation that has the sesi", async () => {
    expect(await cari(f.biasa.slug, f.biasa.sesiId)).toBeNull();
  });

  it("gives null for an expired copy, and for a live copy once the clock passes its expiry", async () => {
    expect(await cari(f.luput.slug, f.luput.sesiId)).toBeNull();
    expect(await cari(f.a.slug, f.a.sesiId, f.a.tamatPada)).toBeNull();
    expect(await cari(f.a.slug, f.a.sesiId, f.a.tamatPada - 1)).not.toBeNull();
  });

  it("gives null for the sesi of ANOTHER copy, and for an unknown slug or sesi", async () => {
    expect(await cari(f.a.slug, f.b.sesiId)).toBeNull();
    expect(await cari(f.b.slug, f.a.sesiId)).toBeNull();
    expect(await cari("tiada-slug-ini", f.a.sesiId)).toBeNull();
    expect(await cari(f.a.slug, "tiada-sesi-ini")).toBeNull();
  });

  it("finds a closed sesi too (any status)", async () => {
    await f.db
      .update(sesiHadir)
      .set({ status: "ditutup", tamat: SEKARANG_SERTAI })
      .where(and(eq(sesiHadir.id, f.b.sesiId), eq(sesiHadir.organisasi_id, f.b.organisasiId)));
    expect(await cari(f.b.slug, f.b.sesiId)).not.toBeNull();
  });
});

describe("pilihAhliSertai", { timeout: MASA_HAD }, () => {
  let f: FixtureSertai;
  let sesiId: string;
  /** Expected `pengguna` demo users of the test sesi, in the order the choice must follow. */
  let urutan: string[];

  beforeAll(async () => {
    f = await sediaSertai();
    const org = f.a.organisasiId;
    const anggota = await f.db.select().from(skema.ahli).where(eq(skema.ahli.organisasi_id, org));
    urutan = anggota
      .filter((a) => a.peranan === "pengguna")
      .sort((x, y) => x.dicipta_pada.getTime() - y.dicipta_pada.getTime() || (x.pengguna_id < y.pengguna_id ? -1 : 1))
      .map((a) => a.pengguna_id);
    expect(urutan.length).toBeGreaterThanOrEqual(2);

    // A sesi of our own, so the test does not depend on who the seed expects: the `pengguna` members, and one
    // `pentadbir` and one `staf` who must never be chosen.
    const [asal] = await f.db.select().from(sesiHadir).where(eq(sesiHadir.id, f.a.sesiId));
    if (asal === undefined) throw new Error("fixture sesi is missing");
    sesiId = randomUUID();
    await f.db.insert(sesiHadir).values({ ...asal, id: sesiId, status: "dibuka", tamat: null });
    const lain = anggota.filter((a) => a.peranan !== "pengguna").map((a) => a.pengguna_id);
    await f.db
      .insert(jangkaan)
      .values([...urutan, ...lain].map((p) => ({ sesi_id: sesiId, pengguna_id: p, organisasi_id: org })));
  }, MASA_HAD);

  const tanda = (penggunaId: string) =>
    f.db.insert(kehadiran).values({
      id: randomUUID(),
      organisasi_id: f.a.organisasiId,
      sesi_id: sesiId,
      pengguna_id: penggunaId,
      status: "hadir",
      pada: SEKARANG_SERTAI,
      dijangka: true,
      manual: false,
      ditanda_oleh: null,
    });

  async function peranan(penggunaId: string | null) {
    if (penggunaId === null) return null;
    const [baris] = await f.db
      .select({ peranan: skema.ahli.peranan })
      .from(skema.ahli)
      .innerJoin(skema.demoPengguna, eq(skema.demoPengguna.pengguna_id, skema.ahli.pengguna_id))
      .where(and(eq(skema.ahli.pengguna_id, penggunaId), eq(skema.ahli.organisasi_id, f.a.organisasiId)));
    return baris?.peranan ?? null;
  }

  it("returns the first expected pengguna without a kehadiran, then the next one after each check-in", async () => {
    const dipilih: string[] = [];
    for (let i = 0; i < urutan.length; i++) {
      const id = await pilihAhliSertai(f.db, f.a.organisasiId, sesiId);
      expect(id).toBe(urutan[i]);
      expect(await peranan(id)).toBe("pengguna");
      dipilih.push(id ?? "");
      await tanda(id ?? "");
    }
    expect(new Set(dipilih).size).toBe(urutan.length);
  });

  it("when every expected member is present, still returns a pengguna demo user (the first one)", async () => {
    const id = await pilihAhliSertai(f.db, f.a.organisasiId, sesiId);
    expect(await peranan(id)).toBe("pengguna");
    expect(id).toBe(await pilihPenggunaDemo(f.db, f.a.organisasiId, "pengguna"));
  });

  it("never returns a pentadbir or staf, even when only they are on the expected list", async () => {
    const anggota = await f.db.select().from(skema.ahli).where(eq(skema.ahli.organisasi_id, f.a.organisasiId));
    const [asal] = await f.db.select().from(sesiHadir).where(eq(sesiHadir.id, f.a.sesiId));
    if (asal === undefined) throw new Error("fixture sesi is missing");
    const idLain = randomUUID();
    await f.db.insert(sesiHadir).values({ ...asal, id: idLain, status: "dibuka", tamat: null });
    const bukanPengguna = anggota.filter((a) => a.peranan !== "pengguna").map((a) => a.pengguna_id);
    expect(bukanPengguna.length).toBeGreaterThan(0);
    await f.db
      .insert(jangkaan)
      .values(bukanPengguna.map((p) => ({ sesi_id: idLain, pengguna_id: p, organisasi_id: f.a.organisasiId })));
    const id = await pilihAhliSertai(f.db, f.a.organisasiId, idLain);
    expect(await peranan(id)).toBe("pengguna");
    expect(bukanPengguna).not.toContain(id);
  });

  it("J10-c: the choice is always a pengguna demo user of THAT organisation", async () => {
    for (const salinan of [f.a, f.b]) {
      const id = await pilihAhliSertai(f.db, salinan.organisasiId, salinan.sesiId);
      const [ahliBaris] = await f.db
        .select()
        .from(skema.ahli)
        .where(and(eq(skema.ahli.pengguna_id, id ?? ""), eq(skema.ahli.organisasi_id, salinan.organisasiId)));
      expect(ahliBaris?.peranan).toBe("pengguna");
    }
  });

  it("returns null for an organisation that has no such user", async () => {
    expect(await pilihAhliSertai(f.db, f.biasa.organisasiId, f.biasa.sesiId)).toBeNull();
  });
});
