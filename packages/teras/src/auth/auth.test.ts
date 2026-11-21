// packages/teras/src/auth/auth.test.ts
// Vitest integration tests for ciptaAuth and pengawalPeranan.
// Each test gets a fresh in-memory SQLite database via dbUjian().

import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import { dbUjian } from "../db/ujian";
import { buatAhli, buatOrg, ID_LUAR, ID_ORG, ID_PENGGUNA, ID_PENTADBIR, ID_STAF } from "../ujian/fixture";
import { ciptaAuth } from "./ciptaAuth";
import { pengawalPeranan } from "./pengawal";

// ---------------------------------------------------------------------------
// Test helpers — fictional data, no real PII
// ---------------------------------------------------------------------------

const RAHSIA_UJIAN = "kunci-rahsia-ujian-rangka-32-watak-sah";
const URL_ASAS_UJIAN = "http://localhost";

const EMAIL_A = "ali@contoh.test";
const NAMA_A = "Ali Bin Abu";
const KATA_LALUAN_SAH = "KataLaluan8!";
const KATA_LALUAN_SALAH = "salah-sama-sekali";

// ---------------------------------------------------------------------------
// ciptaAuth — sign-up and sign-in
// ---------------------------------------------------------------------------

describe("ciptaAuth", () => {
  // daftarAwam: true in every instance below: these tests create accounts through the server API (private instances),
  // while the default of ciptaAuth is public sign-up off.
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
  });

  it("sign-up berjaya dan kembalikan sesi", async () => {
    const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: URL_ASAS_UJIAN, daftarAwam: true });

    const response = await auth.api.signUpEmail({
      body: { name: NAMA_A, email: EMAIL_A, password: KATA_LALUAN_SAH },
    });

    expect(response.user).toBeDefined();
    expect(response.user.email).toBe(EMAIL_A);
    expect(response.user.name).toBe(NAMA_A);
  });

  it("sign-in berjaya selepas sign-up", async () => {
    const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: URL_ASAS_UJIAN, daftarAwam: true });

    await auth.api.signUpEmail({
      body: { name: NAMA_A, email: EMAIL_A, password: KATA_LALUAN_SAH },
    });

    const response = await auth.api.signInEmail({
      body: { email: EMAIL_A, password: KATA_LALUAN_SAH },
    });

    expect(response.user).toBeDefined();
    expect(response.user.email).toBe(EMAIL_A);
  });

  it("sign-in ditolak dengan kata laluan salah", async () => {
    const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: URL_ASAS_UJIAN, daftarAwam: true });

    await auth.api.signUpEmail({
      body: { name: NAMA_A, email: EMAIL_A, password: KATA_LALUAN_SAH },
    });

    await expect(
      auth.api.signInEmail({
        body: { email: EMAIL_A, password: KATA_LALUAN_SALAH },
      }),
    ).rejects.toBeDefined();
  });

  it("kata laluan tersimpan sebagai cincang — bukan teks biasa", async () => {
    const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: URL_ASAS_UJIAN, daftarAwam: true });

    await auth.api.signUpEmail({
      body: { name: NAMA_A, email: EMAIL_A, password: KATA_LALUAN_SAH },
    });

    // Query akaun table directly to verify password is not stored in plaintext
    const { akaun } = await import("../db/skema");
    const { eq } = await import("drizzle-orm");

    const baris = await db
      .select({ password: akaun.password })
      .from(akaun)
      .where(eq(akaun.providerId, "credential"))
      .limit(1);

    expect(baris.length).toBe(1);
    const baris0 = baris[0];
    expect(baris0).toBeDefined();
    // Password must not be stored as plaintext
    expect(baris0?.password).not.toBe(KATA_LALUAN_SAH);
    // Password hash must be a non-empty string
    expect(typeof baris0?.password).toBe("string");
    expect((baris0?.password ?? "").length).toBeGreaterThan(0);
  });

  it("kata laluan pendek ditolak (< 8 aksara)", async () => {
    const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: URL_ASAS_UJIAN, daftarAwam: true });

    await expect(
      auth.api.signUpEmail({
        body: { name: NAMA_A, email: EMAIL_A, password: "abc123" },
      }),
    ).rejects.toBeDefined();
  });

  it("sign-up ditolak secara lalai (daftarAwam tidak diberi)", async () => {
    const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: URL_ASAS_UJIAN });

    await expect(
      auth.api.signUpEmail({ body: { name: NAMA_A, email: EMAIL_A, password: KATA_LALUAN_SAH } }),
    ).rejects.toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// pengawalPeranan
// ---------------------------------------------------------------------------

describe("pengawalPeranan", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db, ID_ORG, "bengkel-jaya");
    await buatAhli(db, ID_PENTADBIR, "pentadbir", ID_ORG);
    await buatAhli(db, ID_STAF, "staf", ID_ORG);
    await buatAhli(db, ID_PENGGUNA, "pengguna", ID_ORG);
  });

  it('{ jenis: "ok" } — pentadbir dibenarkan', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: ID_PENTADBIR,
      slug: "bengkel-jaya",
      dibenarkan: ["pentadbir"],
    });

    expect(hasil.jenis).toBe("ok");
    if (hasil.jenis === "ok") {
      expect(hasil.peranan).toBe("pentadbir");
      expect(hasil.organisasi.slug).toBe("bengkel-jaya");
    }
  });

  it('{ jenis: "ok" } — staf dibenarkan dalam senarai pelbagai', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: ID_STAF,
      slug: "bengkel-jaya",
      dibenarkan: ["pentadbir", "staf"],
    });

    expect(hasil.jenis).toBe("ok");
    if (hasil.jenis === "ok") {
      expect(hasil.peranan).toBe("staf");
    }
  });

  it('{ jenis: "tiada-org" } — slug tidak wujud', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: ID_PENTADBIR,
      slug: "org-tiada-langsung",
      dibenarkan: ["pentadbir"],
    });

    expect(hasil.jenis).toBe("tiada-org");
  });

  it('{ jenis: "belum-masuk" } — penggunaId null', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: null,
      slug: "bengkel-jaya",
      dibenarkan: ["pentadbir"],
    });

    expect(hasil.jenis).toBe("belum-masuk");
  });

  it('{ jenis: "tiada-akses" } — pengguna bukan ahli org', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: ID_LUAR,
      slug: "bengkel-jaya",
      dibenarkan: ["pentadbir", "staf", "pengguna"],
    });

    expect(hasil.jenis).toBe("tiada-akses");
    if (hasil.jenis === "tiada-akses") {
      expect(hasil.kunci).toBe("ralat.tiadaAkses");
    }
  });

  it('{ jenis: "tiada-akses" } — pengguna biasa cuba akses pentadbir', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: ID_PENGGUNA,
      slug: "bengkel-jaya",
      dibenarkan: ["pentadbir"],
    });

    expect(hasil.jenis).toBe("tiada-akses");
  });

  it('{ jenis: "tiada-akses" } — staf cuba akses pentadbir sahaja', async () => {
    const hasil = await pengawalPeranan(db, {
      penggunaId: ID_STAF,
      slug: "bengkel-jaya",
      dibenarkan: ["pentadbir"],
    });

    expect(hasil.jenis).toBe("tiada-akses");
  });
});
