import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { type Auth, ciptaAuth } from "../auth/ciptaAuth";
import type { Db } from "../db/sambung";
import {
  akaun as akaunJadual,
  pengguna,
  sesi as sesiJadual,
  organisasi as tabelOrganisasi,
  tetapan as tetapanJadual,
} from "../db/skema";
import { dbUjian } from "../db/ujian";
import { type Benih, kataLaluanBenih, semai, skemaBenih } from "./benih";

const RAHSIA_UJIAN = "test-secret-rangka-2026-00000000000000000000000";

const FIXTURE: Benih = {
  kataLaluanDemo: "test-pass-2026",
  organisasi: [
    {
      slug: "test-org-satu",
      nama: "Organisasi Ujian Satu",
      tetapan: {
        nama: "Organisasi Ujian Satu",
        warna: "#3D4A42",
        tajuk: { ms: "Organisasi Ujian", en: "Test Organisation" },
        subtajuk: { ms: "", en: "" },
      },
      ahli: [
        { nama: "Ujian Admin", emel: "admin-ujian@contoh.test", peranan: "pentadbir" },
        { nama: "Ujian Pengguna", emel: "user-ujian@contoh.test", peranan: "pengguna" },
      ],
    },
  ],
};

// Pure: no database, no hashing.
describe("kataLaluanBenih", () => {
  const data: Benih = { ...FIXTURE, kataLaluanDemo: "kata-fail-fixture" };
  const panjang = "x".repeat(24);

  it("returns the environment value when it is set", () => {
    expect(kataLaluanBenih(data, { RANGKA_KATA_BENIH: panjang })).toBe(panjang);
  });
  it("returns the file value when the variable is unset or empty", () => {
    expect(kataLaluanBenih(data, {})).toBe(data.kataLaluanDemo);
    expect(kataLaluanBenih(data, { RANGKA_KATA_BENIH: "" })).toBe(data.kataLaluanDemo);
    expect(kataLaluanBenih(data, { RANGKA_KATA_BENIH: undefined })).toBe(data.kataLaluanDemo);
  });
  it("throws without the value when it is shorter than 24 characters", () => {
    const pendek = "rahsia-pendek-123";
    expect(() => kataLaluanBenih(data, { RANGKA_KATA_BENIH: pendek })).toThrow(/at least 24/);
    try {
      kataLaluanBenih(data, { RANGKA_KATA_BENIH: pendek });
    } catch (e) {
      expect((e as Error).message).not.toContain(pendek);
    }
  });
});

// Two full seeds with password hashing per test; 5 s is too tight on a loaded shared host.
describe("semai", { timeout: 60_000 }, () => {
  let db: Db;
  let auth: Auth;

  beforeEach(async () => {
    db = await dbUjian();
    auth = ciptaAuth(db, {
      rahsia: RAHSIA_UJIAN,
      urlAsas: "http://localhost:3000",
      daftarAwam: true, // the seed signs accounts up on the server through its own private instance
    });
  });

  it("creates organisations and users on first run", async () => {
    const hasil = await semai(db, auth, FIXTURE);

    expect(hasil.organisasi).toBe(1);
    expect(hasil.pengguna).toBe(2);

    // Verify organisasi exists
    const orgs = await db
      .select({ id: tabelOrganisasi.id, slug: tabelOrganisasi.slug })
      .from(tabelOrganisasi)
      .where(eq(tabelOrganisasi.slug, "test-org-satu"));
    expect(orgs).toHaveLength(1);

    // Verify pengguna exist
    const users = await db
      .select({ email: pengguna.email })
      .from(pengguna)
      .where(eq(pengguna.email, "admin-ujian@contoh.test"));
    expect(users).toHaveLength(1);
  });

  it("is idempotent — second run creates no new rows", async () => {
    await semai(db, auth, FIXTURE);
    const hasil2 = await semai(db, auth, FIXTURE);

    expect(hasil2.organisasi).toBe(0);
    expect(hasil2.pengguna).toBe(0);
  });

  describe("tetapan on re-run", () => {
    const DUA_ORG: Benih = {
      ...FIXTURE,
      organisasi: [
        ...FIXTURE.organisasi,
        {
          slug: "test-org-dua",
          nama: "Organisasi Ujian Dua",
          tetapan: { nama: "Organisasi Ujian Dua", warna: "#3D4A42" },
          ahli: [{ nama: "Ujian Dua", emel: "dua-ujian@contoh.test", peranan: "pentadbir" }],
        },
      ],
    };

    const bacaTetapan = async () =>
      (await db.select().from(tetapanJadual)).sort((a, b) => a.organisasi_id.localeCompare(b.organisasi_id));
    const idOrg = async (slug: string) => {
      const rows = await db
        .select({ id: tabelOrganisasi.id })
        .from(tabelOrganisasi)
        .where(eq(tabelOrganisasi.slug, slug));
      return rows[0]?.id ?? "";
    };

    it("leaves tetapan rows (including the timestamp) identical when nothing changed", async () => {
      await semai(db, auth, DUA_ORG);
      const pertama = await bacaTetapan();
      await new Promise((r) => setTimeout(r, 5));
      await semai(db, auth, DUA_ORG);
      expect(await bacaTetapan()).toEqual(pertama);
    });

    it("resets a changed organisation to the seed and moves only its timestamp", async () => {
      await semai(db, auth, DUA_ORG);
      const satu = await idOrg("test-org-satu");
      const dua = await idOrg("test-org-dua");
      const sebelum = await bacaTetapan();
      const asalSatu = sebelum.find((r) => r.organisasi_id === satu);
      const asalDua = sebelum.find((r) => r.organisasi_id === dua);

      await db
        .update(tetapanJadual)
        .set({ data: { ...(asalSatu?.data ?? {}), warna: "#112233" }, dikemas_kini_pada: new Date(0) })
        .where(eq(tetapanJadual.organisasi_id, satu));
      await semai(db, auth, DUA_ORG);

      const selepas = await bacaTetapan();
      const baruSatu = selepas.find((r) => r.organisasi_id === satu);
      expect(baruSatu?.data).toEqual(asalSatu?.data);
      expect(baruSatu?.dikemas_kini_pada.getTime()).toBeGreaterThan(0);
      expect(selepas.find((r) => r.organisasi_id === dua)).toEqual(asalDua);
    });
  });

  describe("seed password", () => {
    const KATA_B = "kata-benih-b-rawak-2026-xyz";
    const ADMIN = FIXTURE.organisasi[0]?.ahli[0]?.emel ?? "";
    const masuk = (kataLaluan: string) => auth.api.signInEmail({ body: { email: ADMIN, password: kataLaluan } });

    it("replaces the password of existing users, ends their logins and counts them", async () => {
      await semai(db, auth, FIXTURE);
      await masuk(FIXTURE.kataLaluanDemo); // a login from before the change
      expect((await db.select().from(sesiJadual)).length).toBeGreaterThan(0);

      const hasil = await semai(db, auth, FIXTURE, { kataLaluan: KATA_B });
      expect(hasil.kataDitukar).toBe(FIXTURE.organisasi.flatMap((o) => o.ahli).length);
      expect(hasil.pengguna).toBe(0);
      expect(await db.select().from(sesiJadual)).toHaveLength(0);

      await expect(masuk(KATA_B)).resolves.toBeDefined();
      await expect(masuk(FIXTURE.kataLaluanDemo)).rejects.toThrow();
    });

    it("writes nothing when the password already matches", async () => {
      await semai(db, auth, FIXTURE, { kataLaluan: KATA_B });
      const akaunSebelum = await db.select().from(akaunJadual);
      const hasil = await semai(db, auth, FIXTURE, { kataLaluan: KATA_B });
      expect(hasil.kataDitukar).toBe(0);
      expect(await db.select().from(akaunJadual)).toEqual(akaunSebelum);
    });

    it("gives new users the given password and counts none as replaced", async () => {
      const hasil = await semai(db, auth, FIXTURE, { kataLaluan: KATA_B });
      expect(hasil.kataDitukar).toBe(0);
      await expect(masuk(KATA_B)).resolves.toBeDefined();
      await expect(masuk(FIXTURE.kataLaluanDemo)).rejects.toThrow();
    });

    it("sets a renamed organisation back to the file name, and only then writes", async () => {
      await semai(db, auth, FIXTURE);
      const slug = FIXTURE.organisasi[0]?.slug ?? "";
      const nama = FIXTURE.organisasi[0]?.nama ?? "";
      await db.update(tabelOrganisasi).set({ nama: "Nama diubah" }).where(eq(tabelOrganisasi.slug, slug));
      await semai(db, auth, FIXTURE);
      const [baris] = await db.select().from(tabelOrganisasi).where(eq(tabelOrganisasi.slug, slug));
      expect(baris?.nama).toBe(nama);
    });
  });

  it("throws on invalid tetapan (bad colour)", async () => {
    const baduBenih: Benih = {
      ...FIXTURE,
      organisasi: [
        {
          ...(FIXTURE.organisasi[0] as Benih["organisasi"][number]),
          tetapan: {
            ...FIXTURE.organisasi[0]?.tetapan,
            warna: "not-a-colour",
          },
        },
      ],
    };

    await expect(semai(db, auth, baduBenih)).rejects.toThrow();
    // Nothing is written when the seed file is invalid
    expect(await db.select().from(tabelOrganisasi)).toHaveLength(0);
  });

  it("validates benih.json schema and email domain", () => {
    // Load actual benih.json
    const benihPath = fileURLToPath(new URL("../../benih.json", import.meta.url));
    const benihRaw = readFileSync(benihPath, "utf-8");
    const dataBenih = JSON.parse(benihRaw);

    // Schema passes
    const hasil = skemaBenih.safeParse(dataBenih);
    expect(hasil.success).toBe(true);

    // All emails end with .test
    if (hasil.success) {
      for (const org of hasil.data.organisasi) {
        for (const mb of org.ahli) {
          expect(mb.emel).toMatch(/\.test$/);
        }
      }
      if (hasil.data.juri) {
        for (const mb of hasil.data.juri) {
          expect(mb.emel).toMatch(/\.test$/);
        }
      }
    }
  });
});
