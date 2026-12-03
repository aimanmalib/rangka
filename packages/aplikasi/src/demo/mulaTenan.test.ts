// Tests of the demo start handler, steps 4 to 6: reuse, new tenant, the demo user, the session (demo task 13: R1, R4;
// D1 isolation and D5 reuse through the handler). The template is the real teras seed, jury member included.

import { skema } from "@rangka/teras/pelayan";
import { ringkasanTeras } from "@rangka/teras/ujian/demo";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  aplikasiUji,
  ipBaharu,
  keahlian,
  kiraanMula,
  kukiDariJawapan,
  lokasi,
  sediaMula,
  slugDari,
  tetapanUji,
} from "./mulaUjian";
import { terbitSesiDemo } from "./sesi";

const MS_JAM = 3_600_000;
let s: Awaited<ReturnType<typeof sediaMula>>;

beforeAll(async () => {
  s = await sediaMula();
}, 120_000);

afterEach(() => {
  s.jam.nilai = null;
  s.tetapan.semasa = tetapanUji();
});

const orgIkutSlug = async (slug: string) => (await s.db.select().from(skema.organisasi)).find((o) => o.slug === slug);

/** Members of the template with a role, first by creation order (what the clone copies). */
async function ahliTemplat(peranan: "pentadbir" | "staf") {
  const [ahli, pengguna] = await Promise.all([s.db.select().from(skema.ahli), s.db.select().from(skema.pengguna)]);
  return ahli
    .filter((a) => a.organisasi_id === s.templatId && a.peranan === peranan)
    .sort((a, b) => a.dicipta_pada.getTime() - b.dicipta_pada.getTime())
    .map((a) => pengguna.find((p) => p.id === a.pengguna_id));
}

describe("pengendaliMula: a new tenant", () => {
  it("creates one tenant for a visitor with no cookie and redirects to /<lokal>/o/<slug>", async () => {
    const sebelum = await kiraanMula(s.db, false);
    const res = await s.minta({ lokal: "en" });
    expect(res.status).toBe(303);
    const slug = slugDari(res);
    expect(res.headers.get("location")).toBe(`/en/o/${slug}`);
    expect(slug.startsWith("uji-")).toBe(true);

    const kini = await kiraanMula(s.db, false);
    expect(kini.organisasi).toBe(sebelum.organisasi + 1);
    expect(kini.demoOrganisasi).toBe(sebelum.demoOrganisasi + 1);
    expect(kini.sesi).toBe(sebelum.sesi + 1);
  });

  it("returns a cookie that getSession accepts, for a demo user who belongs to that tenant only", async () => {
    const res = await s.minta({ butang: "admin" });
    const sesi = await s.sesiDari(kukiDariJawapan(res));
    expect(sesi).not.toBeNull();
    const ahli = await keahlian(s.db, sesi?.user.id ?? "");
    expect(ahli).toHaveLength(1);
    expect(ahli[0]?.organisasi_id).toBe((await orgIkutSlug(slugDari(res)))?.id);
    expect(ahli[0]?.peranan).toBe("pentadbir");
  });

  it("gives the role of the button, and the session ends with the tenant", async () => {
    const res = await s.minta({ butang: "guru" });
    const sesi = await s.sesiDari(kukiDariJawapan(res));
    expect((await keahlian(s.db, sesi?.user.id ?? ""))[0]?.peranan).toBe("staf");
    const org = await orgIkutSlug(slugDari(res));
    const demo = (await s.db.select().from(skema.demoOrganisasi)).find((d) => d.organisasi_id === org?.id);
    expect(sesi?.session.expiresAt.getTime()).toBe(demo?.tamat_pada);
  });

  it("never signs in as the jury copy: the user is the template's own pentadbir or staf", async () => {
    const pentadbir = await ahliTemplat("pentadbir");
    const juri = (await s.db.select().from(skema.pengguna)).find((p) => p.email === "demo@contoh.test");
    // The test only means something while the jury member is one of several pentadbir of the template.
    expect(pentadbir.length).toBeGreaterThan(1);
    expect(pentadbir.some((p) => p?.id === juri?.id)).toBe(true);
    expect(pentadbir[0]?.id).not.toBe(juri?.id);

    for (let i = 0; i < 3; i++) {
      const sesi = await s.sesiDari(kukiDariJawapan(await s.minta({ butang: "admin" })));
      expect(sesi?.user.name).toBe(pentadbir[0]?.name);
      expect(sesi?.user.name).not.toBe(juri?.name);
    }
    const guru = await s.sesiDari(kukiDariJawapan(await s.minta({ butang: "guru" })));
    expect(guru?.user.name).toBe((await ahliTemplat("staf"))[0]?.name);
  });

  it("writes demo.mula with the app, the role and whether the tenant is new, and nothing about the visitor", async () => {
    const pertama = await s.minta({ butang: "guru" });
    await s.minta({ butang: "guru", kuki: kukiDariJawapan(pertama) });
    const org = await orgIkutSlug(slugDari(pertama));
    const baris = (await s.db.select().from(skema.audit))
      .filter((a) => a.organisasi_id === org?.id && a.tindakan === "demo.mula")
      .sort((x, y) => x.id - y.id);
    expect(baris.map((b) => b.butiran)).toEqual([
      { aplikasi: aplikasiUji, peranan: "staf", baharu: true },
      { aplikasi: aplikasiUji, peranan: "staf", baharu: false },
    ]);
    for (const b of baris) {
      expect(JSON.stringify(b)).not.toContain(slugDari(pertama));
      expect(JSON.stringify(b)).not.toContain("203.0.");
    }
  });
});

describe("pengendaliMula: D5 reuse", () => {
  it("a start with the returned cookie reuses the tenant and creates no organisation or user", async () => {
    const pertama = await s.minta({ butang: "admin" });
    const sebelum = await kiraanMula(s.db, false);
    const kedua = await s.minta({ butang: "admin", kuki: kukiDariJawapan(pertama) });
    expect(slugDari(kedua)).toBe(slugDari(pertama));
    const kini = await kiraanMula(s.db, false);
    expect(kini.organisasi).toBe(sebelum.organisasi);
    expect(kini.pengguna).toBe(sebelum.pengguna);
    expect(kini.demoOrganisasi).toBe(sebelum.demoOrganisasi);
    expect(kini.sesi).toBe(sebelum.sesi + 1);
  });

  it("the other button gives the other role's user of the same tenant", async () => {
    const pertama = await s.minta({ butang: "admin" });
    const kedua = await s.minta({ butang: "guru", kuki: kukiDariJawapan(pertama) });
    expect(slugDari(kedua)).toBe(slugDari(pertama));
    const [a, b] = await Promise.all([s.sesiDari(kukiDariJawapan(pertama)), s.sesiDari(kukiDariJawapan(kedua))]);
    expect(a?.user.id).not.toBe(b?.user.id);
    const [ahliA] = await keahlian(s.db, a?.user.id ?? "");
    const [ahliB] = await keahlian(s.db, b?.user.id ?? "");
    expect(ahliA?.organisasi_id).toBe(ahliB?.organisasi_id);
    expect([ahliA?.peranan, ahliB?.peranan]).toEqual(["pentadbir", "staf"]);
  });

  it("a cookie of an expired tenant is not reused: a new tenant is made and the old one swept", async () => {
    const t0 = Date.now();
    s.jam.nilai = t0;
    const lama = await s.minta({ butang: "admin" });
    expect(await s.slugTenan()).toContain(slugDari(lama));

    s.jam.nilai = t0 + 3 * MS_JAM; // the tenant lives 2 hours in these tests
    const baharu = await s.minta({ butang: "admin", kuki: kukiDariJawapan(lama) });
    expect(slugDari(baharu)).not.toBe("");
    expect(slugDari(baharu)).not.toBe(slugDari(lama));
    expect(await s.slugTenan()).not.toContain(slugDari(lama));
    expect(await s.slugTenan()).toContain(slugDari(baharu));
  });

  it("a cookie of a non-demo user (the template's own pentadbir) is not reused and the template stays unchanged", async () => {
    const asal = (await ahliTemplat("pentadbir"))[0];
    const sesi = await terbitSesiDemo(s.auth, {
      penggunaId: asal?.id ?? "",
      tamatPada: Date.now() + MS_JAM,
      sekarang: Date.now(),
    });
    const kuki = [sesi.setCookie, ...sesi.setCookieLain].map((c) => c.split(";")[0]).join("; ");
    expect((await s.sesiDari(kuki))?.user.id).toBe(asal?.id);

    const templatSebelum = await ringkasanTeras(s.db, s.templatId);
    const sebelum = await kiraanMula(s.db, false);
    const res = await s.minta({ kuki });
    expect(slugDari(res).startsWith("uji-")).toBe(true);
    expect(await ringkasanTeras(s.db, s.templatId)).toBe(templatSebelum);
    expect((await kiraanMula(s.db, false)).demoOrganisasi).toBe(sebelum.demoOrganisasi + 1);
  });

  it("a cookie that better-auth refuses makes a new tenant", async () => {
    const sebelum = (await kiraanMula(s.db, false)).demoOrganisasi;
    const res = await s.minta({ kuki: "ujian.session_token=sampah.sampah" });
    expect(slugDari(res)).not.toBe("");
    expect((await kiraanMula(s.db, false)).demoOrganisasi).toBe(sebelum + 1);
  });
});

describe("pengendaliMula: D1 isolation", () => {
  it("two visitors without cookies get two tenants, and neither cookie reaches the other's rows", async () => {
    const a = await s.minta({});
    const b = await s.minta({});
    expect(slugDari(a)).not.toBe(slugDari(b));
    const [sa, sb] = await Promise.all([s.sesiDari(kukiDariJawapan(a)), s.sesiDari(kukiDariJawapan(b))]);
    expect(sa?.user.id).not.toBe(sb?.user.id);
    const orgA = (await keahlian(s.db, sa?.user.id ?? ""))[0]?.organisasi_id;
    const orgB = (await keahlian(s.db, sb?.user.id ?? ""))[0]?.organisasi_id;
    expect(orgA).not.toBe(orgB);

    // B's cookie, used for a start, stays in B's tenant.
    expect(slugDari(await s.minta({ kuki: kukiDariJawapan(b) }))).toBe(slugDari(b));
    const semuaAhli = await s.db.select().from(skema.ahli);
    expect(semuaAhli.filter((x) => x.organisasi_id === orgA).some((x) => x.pengguna_id === sb?.user.id)).toBe(false);
    expect(semuaAhli.filter((x) => x.organisasi_id === orgB).some((x) => x.pengguna_id === sa?.user.id)).toBe(false);
  });
});

describe("pengendaliMula: a button that names its own template", () => {
  const LAIN = "rumah-hantu";
  const butang = [
    { kunci: "admin", peranan: "pentadbir", label: "demo.cubaAdmin" },
    { kunci: "guru", peranan: "staf", label: "demo.cubaGuru" },
    { kunci: "hantu-admin", peranan: "pentadbir", label: "demo.cubaAdmin", templat: LAIN },
    { kunci: "hantu-guru", peranan: "staf", label: "demo.cubaGuru", templat: LAIN },
    { kunci: "asing", peranan: "staf", label: "demo.cubaGuru", templat: "bukan-milik-apl" },
  ] as const;
  let t: Awaited<ReturnType<typeof sediaMula>>;

  beforeAll(async () => {
    t = await sediaMula({ templatLain: LAIN });
  }, 120_000);

  afterEach(() => {
    t.jam.nilai = null;
    t.tetapan.semasa = tetapanUji({ butang: [...butang] });
  });

  const baris = async (slug: string) => {
    const org = (await t.db.select().from(skema.organisasi)).find((o) => o.slug === slug);
    const demo = (await t.db.select().from(skema.demoOrganisasi)).find((d) => d.organisasi_id === org?.id);
    return { org, demo };
  };
  const namaOrg = async (id: string | null) =>
    (await t.db.select().from(skema.organisasi)).find((o) => o.id === id)?.nama;

  it("clones from the organisation of the named template and records its key", async () => {
    t.tetapan.semasa = tetapanUji({ butang: [...butang] });
    const hantu = await baris(slugDari(await t.minta({ butang: "hantu-admin" })));
    expect(hantu.org?.nama).toBe(await namaOrg(t.templatLainId));
    expect(hantu.demo?.templat).toBe(LAIN);
    expect(hantu.demo?.aplikasi).toBe(aplikasiUji);

    const biasa = await baris(slugDari(await t.minta({ butang: "admin" })));
    expect(biasa.org?.nama).toBe(await namaOrg(t.templatId));
    expect(biasa.org?.nama).not.toBe(hantu.org?.nama);
    expect(biasa.demo?.templat).toBe(aplikasiUji);
  });

  it("does not reuse a tenant of template A for a button of template B, and reuses it for another button of A", async () => {
    t.tetapan.semasa = tetapanUji({ butang: [...butang] });
    const a = await t.minta({ butang: "admin" });
    const kukiA = kukiDariJawapan(a);

    const sebelum = (await kiraanMula(t.db, false)).demoOrganisasi;
    const b = await t.minta({ butang: "hantu-admin", kuki: kukiA });
    expect(slugDari(b)).not.toBe(slugDari(a));
    expect((await kiraanMula(t.db, false)).demoOrganisasi).toBe(sebelum + 1);

    // Another button of B with B's cookie: the same tenant, the other role.
    const kukiB = kukiDariJawapan(b);
    const b2 = await t.minta({ butang: "hantu-guru", kuki: kukiB });
    expect(slugDari(b2)).toBe(slugDari(b));
    expect((await kiraanMula(t.db, false)).demoOrganisasi).toBe(sebelum + 1);
    const sesi = await t.sesiDari(kukiDariJawapan(b2));
    expect((await keahlian(t.db, sesi?.user.id ?? ""))[0]?.peranan).toBe("staf");

    // And back: a button of A with B's cookie makes a new tenant of A; A's own cookie still reaches the first one.
    const a2 = await t.minta({ butang: "guru", kuki: kukiB });
    expect(slugDari(a2)).not.toBe(slugDari(b));
    expect(slugDari(a2)).not.toBe(slugDari(a));
    expect(slugDari(await t.minta({ butang: "guru", kuki: kukiA }))).toBe(slugDari(a));
  });

  it("treats a tenant row with a NULL template as the default template of the app", async () => {
    // Own database: the only demo tenant is the NULL row, so the update needs no WHERE.
    const u = await sediaMula({ templatLain: LAIN });
    u.tetapan.semasa = tetapanUji({ butang: [...butang] });
    const a = await u.minta({ butang: "admin" });
    await u.db.update(skema.demoOrganisasi).set({ templat: null });
    expect((await u.db.select().from(skema.demoOrganisasi))[0]?.templat).toBeNull();
    const kuki = kukiDariJawapan(a);

    expect(slugDari(await u.minta({ butang: "guru", kuki }))).toBe(slugDari(a));
    const sebelum = (await kiraanMula(u.db, false)).demoOrganisasi;
    expect(slugDari(await u.minta({ butang: "hantu-guru", kuki }))).not.toBe(slugDari(a));
    expect((await kiraanMula(u.db, false)).demoOrganisasi).toBe(sebelum + 1);
  }, 120_000);

  it("shares one rate-limit budget between the buttons of an app", async () => {
    t.tetapan.semasa = tetapanUji({ butang: [...butang], had: { permulaan: 2, tetingkapMinit: 60 } });
    const ip = ipBaharu();
    expect(slugDari(await t.minta({ butang: "admin", ip }))).not.toBe("");
    expect(slugDari(await t.minta({ butang: "hantu-admin", ip }))).not.toBe("");
    expect(lokasi(await t.minta({ butang: "hantu-guru", ip }))).toContain("demo=had");
    expect(lokasi(await t.minta({ butang: "guru", ip }))).toContain("demo=had");
  });

  it("answers as demo off, and creates nothing, for a button naming a template the app does not own", async () => {
    t.tetapan.semasa = tetapanUji({ butang: [...butang] });
    const sebelum = await kiraanMula(t.db);
    const res = await t.minta({ butang: "asing" });
    expect(lokasi(res)).toBe("/ms/masuk?demo=mati");
    expect(await kiraanMula(t.db)).toEqual(sebelum);
  });
});
