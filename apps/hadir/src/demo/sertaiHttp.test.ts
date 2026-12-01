// `POST /api/demo/sertai` (demo R11, J10-d): method, Origin, settings, rate limit, the scanned sesi, the member, the
// audit entry and the session. Real database, real seeds, real better-auth instance; no network.
// Limits are the tests' own small values; no date of the real clock is used.

import { ipBaharu, kukiDariJawapan, lokasi, semakKepala, tetapanUji } from "@rangka/aplikasi/demo/mulaUjian";
import { peerDariXff } from "@rangka/teras";
import { ciptaAuth, minitTinggal, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { pengendaliSertai } from "./sertaiHttp";
import { type FixtureSertai, laluanSesi, SEKARANG_SERTAI, sediaSertai } from "./ujian/sertaiUjian";

const MASA_HAD = 120_000;
const urlAsas = "http://localhost";
const rahsiaAuth = "kunci-rahsia-ujian-sertai-demo-32-watak-sah!";

let f: FixtureSertai;
let pengendali: (request: Request) => Promise<Response>;
const tetapan = { semasa: tetapanUji() };

beforeAll(async () => {
  f = await sediaSertai();
  const auth = ciptaAuth(f.db, { rahsia: rahsiaAuth, urlAsas, namaKuki: "hadir" });
  pengendali = pengendaliSertai({
    dapatAuth: async () => auth,
    dapatDb: async () => f.db,
    tetapan: () => tetapan.semasa,
    urlAsas,
    peer: (r) => peerDariXff(r.headers.get("x-forwarded-for")),
    sekarang: () => new Date(SEKARANG_SERTAI),
  });
}, MASA_HAD);

interface PilihanMinta {
  kaedah?: string;
  /** `undefined`: the app's own origin; `null`: no Origin header. */
  asal?: string | null;
  ip?: string;
  lokal?: string;
  ke?: string | null;
}

function minta(p: PilihanMinta = {}): Request {
  const kaedah = p.kaedah ?? "POST";
  const kepala = new Headers({ "x-forwarded-for": p.ip ?? ipBaharu() });
  const asal = p.asal === undefined ? urlAsas : p.asal;
  if (asal !== null) kepala.set("origin", asal);
  const ada = kaedah !== "GET" && kaedah !== "HEAD";
  if (ada) kepala.set("content-type", "application/x-www-form-urlencoded");
  const borang = new URLSearchParams();
  if (p.lokal !== undefined) borang.set("lokal", p.lokal);
  if (p.ke !== null && p.ke !== undefined) borang.set("ke", p.ke);
  return new Request(`${urlAsas}/api/demo/sertai`, {
    method: kaedah,
    headers: kepala,
    ...(ada ? { body: borang } : {}),
  });
}

async function hantar(p: PilihanMinta = {}) {
  const res = await pengendali(minta(p));
  semakKepala(res);
  return res;
}

/** Row counts of what a refused join must leave alone. The rate-limit counter is not among them: every attempt counts. */
async function kiraan() {
  return {
    organisasi: (await f.db.select().from(skema.organisasi)).length,
    pengguna: (await f.db.select().from(skema.pengguna)).length,
    ahli: (await f.db.select().from(skema.ahli)).length,
    sesi: (await f.db.select().from(skema.sesi)).length,
    audit: (await f.db.select().from(skema.audit)).length,
    demoOrganisasi: (await f.db.select().from(skema.demoOrganisasi)).length,
    demoPengguna: (await f.db.select().from(skema.demoPengguna)).length,
  };
}

describe("pengendaliSertai", { timeout: MASA_HAD }, () => {
  it.each(["GET", "HEAD", "PUT", "PATCH", "DELETE"])(
    "%s answers 405 with Allow: POST and writes nothing",
    async (kaedah) => {
      const sebelum = await kiraan();
      const res = await hantar({ kaedah, ke: laluanSesi("ms", f.a.slug, f.a.sesiId) });
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("POST");
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(await kiraan()).toEqual(sebelum);
    },
  );

  it("a foreign or missing Origin answers 403 and writes nothing", async () => {
    const sebelum = await kiraan();
    const ke = laluanSesi("ms", f.a.slug, f.a.sesiId);
    for (const asal of ["http://evil.example", null]) {
      const res = await hantar({ asal, ke, lokal: "ms" });
      expect(res.status).toBe(403);
      expect(res.headers.getSetCookie()).toEqual([]);
    }
    expect(await kiraan()).toEqual(sebelum);
  });

  it("demo off, or no valid secret: redirect to the mati error and write nothing", async () => {
    const ke = laluanSesi("en", f.a.slug, f.a.sesiId);
    const sebelum = await kiraan();
    try {
      tetapan.semasa = tetapanUji({ hidup: false });
      const mati = await hantar({ ke, lokal: "en" });
      expect(mati.status).toBe(303);
      expect(lokasi(mati)).toBe("/en/masuk?demo=mati");
      expect(mati.headers.getSetCookie()).toEqual([]);

      tetapan.semasa = tetapanUji({}, null);
      expect(lokasi(await hantar({ ke, lokal: "en" }))).toBe("/en/masuk?demo=mati");
    } finally {
      tetapan.semasa = tetapanUji();
    }
    expect(await kiraan()).toEqual(sebelum);
  });

  it("a valid join: redirect to the rebuilt path, two cookies, a pengguna of THAT copy, one demo.mula audit row", async () => {
    const sesiSebelum = new Set((await f.db.select().from(skema.sesi)).map((s) => s.id));
    const sebelum = await kiraan();
    const auditSebelum = new Set((await f.db.select().from(skema.audit)).map((a) => a.id));

    const res = await hantar({ ke: laluanSesi("ms", f.a.slug, f.a.sesiId), lokal: "ms" });
    expect(res.status).toBe(303);
    expect(lokasi(res)).toBe(laluanSesi("ms", f.a.slug, f.a.sesiId));
    expect(res.headers.getSetCookie()).toHaveLength(2);
    expect(kukiDariJawapan(res)).not.toBe("");

    const baharu = (await f.db.select().from(skema.sesi)).filter((s) => !sesiSebelum.has(s.id));
    expect(baharu).toHaveLength(1);
    const sesi = baharu[0];
    // The session ends no later than the tenant.
    expect(sesi?.expiresAt.getTime()).toBeLessThanOrEqual(f.a.tamatPada);

    const [anggota] = await f.db
      .select()
      .from(skema.ahli)
      .where(and(eq(skema.ahli.pengguna_id, sesi?.userId ?? ""), eq(skema.ahli.organisasi_id, f.a.organisasiId)));
    expect(anggota?.peranan).toBe("pengguna");
    const demo = await f.db
      .select()
      .from(skema.demoPengguna)
      .where(
        and(
          eq(skema.demoPengguna.pengguna_id, sesi?.userId ?? ""),
          eq(skema.demoPengguna.organisasi_id, f.a.organisasiId),
        ),
      );
    expect(demo).toHaveLength(1);

    const selepas = await kiraan();
    expect(selepas).toEqual({ ...sebelum, sesi: sebelum.sesi + 1, audit: sebelum.audit + 1 });
    const auditBaharu = (await f.db.select().from(skema.audit)).filter((a) => !auditSebelum.has(a.id));
    expect(auditBaharu).toHaveLength(1);
    expect(auditBaharu[0]).toMatchObject({
      organisasi_id: f.a.organisasiId,
      aktor_id: sesi?.userId,
      tindakan: "demo.mula",
    });
    expect(auditBaharu[0]?.butiran).toMatchObject({ peranan: "pengguna", baharu: false });
  });

  it("the locale of the redirect follows `ke`, not the form field", async () => {
    const res = await hantar({ ke: laluanSesi("en", f.b.slug, f.b.sesiId), lokal: "ms" });
    expect(lokasi(res)).toBe(laluanSesi("en", f.b.slug, f.b.sesiId));
  });

  it("J10-d: a ke of the template, an ordinary organisation, an expired copy, another copy's sesi or a bad path ends as sertaiTiada and writes nothing", async () => {
    const kes: (string | null)[] = [
      laluanSesi("en", f.templat.slug, f.templat.sesiId),
      laluanSesi("en", f.biasa.slug, f.biasa.sesiId),
      laluanSesi("en", f.luput.slug, f.luput.sesiId),
      laluanSesi("en", f.a.slug, f.b.sesiId),
      `/en/o/${f.a.slug}`,
      "//evil.example/en/o/x/hadir/y",
      null,
    ];
    for (const ke of kes) {
      const sebelum = await kiraan();
      const res = await hantar({ ke, lokal: "en" });
      expect(res.status).toBe(303);
      expect(lokasi(res)).toBe("/en/masuk?demo=sertaiTiada");
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(await kiraan()).toEqual(sebelum);
    }
  });

  it("rate limit: with one start allowed, the second request of one address is refused with the had error", async () => {
    try {
      tetapan.semasa = tetapanUji({ had: { permulaan: 1, tetingkapMinit: 60 } });
      const ip = ipBaharu();
      const ke = laluanSesi("ms", f.a.slug, f.a.sesiId);
      const pertama = await hantar({ ip, ke, lokal: "ms" });
      expect(lokasi(pertama)).toBe(ke);

      const sebelum = await kiraan();
      const kedua = await hantar({ ip, ke, lokal: "ms" });
      expect(kedua.status).toBe(303);
      expect(lokasi(kedua)).toBe(`/ms/masuk?demo=had&minit=${minitTinggal(SEKARANG_SERTAI, 60)}`);
      expect(kedua.headers.getSetCookie()).toEqual([]);
      // No session; only the one `demo.had` audit entry of the window (under the template) is new.
      expect(await kiraan()).toEqual({ ...sebelum, audit: sebelum.audit + 1 });

      // Another address has its own budget.
      expect(lokasi(await hantar({ ip: ipBaharu(), ke, lokal: "ms" }))).toBe(ke);
    } finally {
      tetapan.semasa = tetapanUji();
    }
  });
});
