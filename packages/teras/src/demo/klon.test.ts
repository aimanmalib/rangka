// Clone of the template, teras part (demo task 5; D1 and D2 for the teras tables). Validates demo R1, R2.
// The template is the REAL teras seed of one organisation. Nothing asserts a default setting: the test passes its own values.

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import { ahli, akaun, demoOrganisasi, demoPengguna, organisasi, pengguna, tetapan } from "../db/skema";
import { dbUjian } from "../db/ujian";
import { bacaTetapan } from "../tetapan/servis";
import { type BahagianDemoAplikasi, type KonteksKlon, klonTenan, type PilihanKlon } from "./klon";
import { panjangBase32 } from "./slug";
import {
  anggotaIkutNama,
  bahagianKosong,
  ciptaRawakUjian,
  kiraanTeras,
  ringkasanTeras,
  semaiTemplatTeras,
  type TemplatDisemai,
  tetapanKlonUjian,
} from "./ujian";

const MS_SEHARI = 86_400_000;
const MS_JAM = 3_600_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 3 * MS_SEHARI + 12_345;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjian();
  templat = await semaiTemplatTeras(db, { aplikasi: "ujian", slug: "sk-cempaka-biru", sekarang: SEMAI });
}, MASA_HAD);

function pilihan(opsyen: Partial<PilihanKlon> = {}): PilihanKlon {
  return {
    templat: { organisasiId: templat.organisasiId, disemaiPada: templat.disemaiPada },
    sekarang: SEKARANG,
    rawak: ciptaRawakUjian(7),
    baruId: randomUUID,
    tetapan: tetapanKlonUjian,
    bahagian: bahagianKosong,
    ...opsyen,
  };
}

describe("klonTenan: teras tables (D2)", { timeout: MASA_HAD }, () => {
  it("copies the organisation name and settings and gives the copy a demo slug and a demo marker", async () => {
    const hasil = await klonTenan(db, pilihan());

    const [asal] = await db.select().from(organisasi).where(eq(organisasi.id, templat.organisasiId));
    const [salinan] = await db.select().from(organisasi).where(eq(organisasi.id, hasil.organisasiId));
    expect(salinan?.nama).toBe(asal?.nama);
    expect(salinan?.slug).toBe(hasil.slug);
    expect(salinan?.slug).not.toBe(asal?.slug);
    expect(hasil.slug.startsWith(tetapanKlonUjian.awalanSlug)).toBe(true);
    expect(hasil.slug.length).toBe(
      tetapanKlonUjian.awalanSlug.length + panjangBase32(tetapanKlonUjian.panjangRawakByte),
    );
    expect(salinan?.dicipta_pada.getTime()).toBe(SEKARANG);

    const [tpAsal] = await db.select().from(tetapan).where(eq(tetapan.organisasi_id, templat.organisasiId));
    const [tpSalinan] = await db.select().from(tetapan).where(eq(tetapan.organisasi_id, hasil.organisasiId));
    expect(tpSalinan?.data).toEqual(tpAsal?.data);

    const [penanda] = await db
      .select()
      .from(demoOrganisasi)
      .where(eq(demoOrganisasi.organisasi_id, hasil.organisasiId));
    expect(penanda).toEqual({
      organisasi_id: hasil.organisasiId,
      aplikasi: bahagianKosong.aplikasi,
      templat: "ujian",
      dicipta_pada: SEKARANG,
      tamat_pada: SEKARANG + tetapanKlonUjian.umurJam * MS_JAM,
    });
    expect(hasil.tamatPada - (penanda?.dicipta_pada ?? 0)).toBe(tetapanKlonUjian.umurJam * MS_JAM);
    expect(hasil.tamatPada).toBe(penanda?.tamat_pada);
  });

  it("copies every member as a new verified user with the same name and role, and marks them", async () => {
    const hasil = await klonTenan(db, pilihan());

    expect(await anggotaIkutNama(db, hasil.organisasiId)).toEqual(await anggotaIkutNama(db, templat.organisasiId));

    const asal = await db
      .select({ id: pengguna.id })
      .from(ahli)
      .innerJoin(pengguna, eq(pengguna.id, ahli.pengguna_id))
      .where(eq(ahli.organisasi_id, templat.organisasiId));
    const idAsal = new Set(asal.map((a) => a.id));
    const baharu = await db
      .select({ u: pengguna, a: ahli })
      .from(ahli)
      .innerJoin(pengguna, eq(pengguna.id, ahli.pengguna_id))
      .where(eq(ahli.organisasi_id, hasil.organisasiId));
    expect(baharu.length).toBe(asal.length);
    for (const { u } of baharu) {
      expect(idAsal.has(u.id)).toBe(false);
      expect(u.email).toBe(`${u.id}@${tetapanKlonUjian.domainEmel}`);
      expect(u.emailVerified).toBe(true);
      expect(u.createdAt.getTime()).toBe(SEKARANG);
    }

    // The result lists the new ids by role, and the marker table agrees.
    const markah = await db.select().from(demoPengguna).where(eq(demoPengguna.organisasi_id, hasil.organisasiId));
    const dalamHasil = [...hasil.pengguna.entries()]
      .flatMap(([peranan, id]) => id.map((i) => `${peranan}|${i}`))
      .sort();
    expect(markah.map((m) => `${m.peranan}|${m.pengguna_id}`).sort()).toEqual(dalamHasil);
    expect(dalamHasil.length).toBe(asal.length);
    expect((hasil.pengguna.get("pentadbir") ?? []).length).toBeGreaterThan(0);
    expect((hasil.pengguna.get("staf") ?? []).length).toBeGreaterThan(0);
  });

  it("copies nothing secret or per run: no akaun, sesi, audit or pengesahan row is added, and the template stays byte-identical", async () => {
    const sebelumTemplat = await ringkasanTeras(db, templat.organisasiId);
    const sebelum = await kiraanTeras(db);

    const hasil = await klonTenan(db, pilihan());

    const selepas = await kiraanTeras(db);
    for (const jadual of ["akaun", "sesi", "audit", "pengesahan", "demoTemplat"] as const) {
      expect(selepas[jadual]).toBe(sebelum[jadual]);
    }
    expect(selepas.organisasi).toBe((sebelum.organisasi ?? 0) + 1);
    expect(selepas.demoOrganisasi).toBe((sebelum.demoOrganisasi ?? 0) + 1);
    expect(await ringkasanTeras(db, templat.organisasiId)).toBe(sebelumTemplat);

    // A clone has no password, so nobody can sign in to it by e-mail.
    const ada = await db
      .select()
      .from(akaun)
      .where(inArray(akaun.userId, [...hasil.pengguna.values()].flat()));
    expect(ada).toEqual([]);
  });
});

describe("klonTenan: the app part", { timeout: MASA_HAD }, () => {
  it("runs once, inside the same transaction, with the context of the clone", async () => {
    const konteks: KonteksKlon[] = [];
    let dilihatDalamTx = false;
    const bahagian: BahagianDemoAplikasi = {
      aplikasi: "ujian",
      klon: async (tx, ctx) => {
        konteks.push(ctx);
        const [baris] = await tx
          .select({ id: organisasi.id })
          .from(organisasi)
          .where(eq(organisasi.id, ctx.baharuOrgId));
        dilihatDalamTx = baris !== undefined;
      },
      padam: async () => {},
    };

    const hasil = await klonTenan(db, pilihan({ bahagian }));

    expect(konteks).toHaveLength(1);
    const ctx = konteks[0];
    expect(dilihatDalamTx).toBe(true);
    expect(ctx?.baharuOrgId).toBe(hasil.organisasiId);
    expect(ctx?.templatOrgId).toBe(templat.organisasiId);
    expect(ctx?.delta).toBe(SEKARANG - templat.disemaiPada);
    expect(ctx?.zon).toBe((await bacaTetapan(db, templat.organisasiId)).zonMasa);
    expect(typeof ctx?.baruId()).toBe("string");

    // Every template member is in the map, and maps to a member of the copy.
    const asal = await db
      .select({ id: ahli.pengguna_id })
      .from(ahli)
      .where(eq(ahli.organisasi_id, templat.organisasiId));
    const baharu = new Set(
      (await db.select({ id: ahli.pengguna_id }).from(ahli).where(eq(ahli.organisasi_id, hasil.organisasiId))).map(
        (a) => a.id,
      ),
    );
    expect(ctx?.peta.pengguna.size).toBe(asal.length);
    for (const { id } of asal) {
      const peta = ctx?.peta.pengguna.get(id);
      expect(peta !== undefined && baharu.has(peta)).toBe(true);
    }
  });

  it("leaves nothing behind when the app part throws", async () => {
    const sebelum = await kiraanTeras(db);
    const tajuk = "app part failed";
    const bahagian: BahagianDemoAplikasi = {
      aplikasi: "ujian",
      klon: async (tx, ctx) => {
        // The teras rows are already written inside the transaction when the app part fails.
        const [ada] = await tx.select({ id: organisasi.id }).from(organisasi).where(eq(organisasi.id, ctx.baharuOrgId));
        expect(ada).toBeDefined();
        throw new Error(tajuk);
      },
      padam: async () => {},
    };

    await expect(klonTenan(db, pilihan({ bahagian }))).rejects.toThrow(tajuk);

    expect(await kiraanTeras(db)).toEqual(sebelum);
  });

  it("refuses a missing template and writes nothing", async () => {
    const sebelum = await kiraanTeras(db);
    await expect(
      klonTenan(db, pilihan({ templat: { organisasiId: randomUUID(), disemaiPada: SEMAI } })),
    ).rejects.toThrow(/template/);
    expect(await kiraanTeras(db)).toEqual(sebelum);
  });

  it("rolls back when the slug is already taken (same random bytes twice)", async () => {
    const tetap = () => new Uint8Array(tetapanKlonUjian.panjangRawakByte);
    await klonTenan(db, pilihan({ rawak: tetap }));
    const sebelum = await kiraanTeras(db);

    await expect(klonTenan(db, pilihan({ rawak: tetap }))).rejects.toThrow();

    expect(await kiraanTeras(db)).toEqual(sebelum);
  });
});

describe("klonTenan: two clones (D1)", { timeout: MASA_HAD }, () => {
  it("share no organisation id, slug or user, and each demo user belongs to exactly one organisation: its own", async () => {
    const rawak = ciptaRawakUjian(99);
    const a = await klonTenan(db, pilihan({ rawak }));
    const b = await klonTenan(db, pilihan({ rawak, sekarang: SEKARANG + MS_JAM }));

    expect(a.organisasiId).not.toBe(b.organisasiId);
    expect(a.slug).not.toBe(b.slug);
    const idA = [...a.pengguna.values()].flat();
    const idB = [...b.pengguna.values()].flat();
    expect(idA.filter((i) => idB.includes(i))).toEqual([]);
    expect(new Set([...idA, ...idB]).size).toBe(idA.length + idB.length);

    for (const [org, ids] of [
      [a.organisasiId, idA],
      [b.organisasiId, idB],
    ] as const) {
      for (const id of ids) {
        const keanggotaan = await db.select().from(ahli).where(eq(ahli.pengguna_id, id));
        expect(keanggotaan.map((k) => k.organisasi_id)).toEqual([org]);
        const [markah] = await db.select().from(demoPengguna).where(eq(demoPengguna.pengguna_id, id));
        expect(markah?.organisasi_id).toBe(org);
      }
    }
    // The template's own members are in neither copy.
    const anggotaAsal = await db
      .select({ id: ahli.pengguna_id })
      .from(ahli)
      .where(eq(ahli.organisasi_id, templat.organisasiId));
    for (const { id } of anggotaAsal) {
      expect(idA.includes(id) || idB.includes(id)).toBe(false);
    }
    expect(b.tamatPada - a.tamatPada).toBe(MS_JAM);
  });
});
