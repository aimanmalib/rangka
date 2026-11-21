// Tests of the demo start handler, step 3: rate limit and cap (demo task 13: R5; D8 and D10 through the handler).
// Limits are the tests' own small values. The per-app keying of the counter is tested in teras (`had.test.ts`); the
// handler passes the `aplikasi` of its registered app part. Invented data only.

import { minitTinggal, skema } from "@rangka/teras/pelayan";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ipBaharu, kiraanMula, kukiDariJawapan, lokasi, sediaMula, slugDari, tetapanUji } from "./mulaUjian";

const MS_JAM = 3_600_000;
let s: Awaited<ReturnType<typeof sediaMula>>;

beforeAll(async () => {
  s = await sediaMula();
}, 120_000);

afterEach(() => {
  s.jam.nilai = null;
  s.tetapan.semasa = tetapanUji();
});

describe("pengendaliMula: rate limit", () => {
  it("refuses the (N+1)th start of one address with ?demo=had&minit= and creates nothing", async () => {
    s.tetapan.semasa = tetapanUji({ had: { permulaan: 2, tetingkapMinit: 60 } });
    const t0 = Date.now();
    s.jam.nilai = t0;
    const ip = ipBaharu();
    expect(slugDari(await s.minta({ ip }))).not.toBe("");
    expect(slugDari(await s.minta({ ip }))).not.toBe("");

    const sebelum = await kiraanMula(s.db, false);
    const res = await s.minta({ ip });
    expect(res.status).toBe(303);
    expect(lokasi(res)).toBe(`/ms/masuk?demo=had&minit=${minitTinggal(t0, 60)}`);
    expect(res.headers.getSetCookie()).toEqual([]);
    // Only the first refusal of a window writes an audit entry (under the template); nothing else is created.
    expect(await kiraanMula(s.db, false)).toEqual({ ...sebelum, audit: sebelum.audit + 1 });

    await s.minta({ ip });
    expect((await kiraanMula(s.db, false)).audit).toBe(sebelum.audit + 1);
  });

  it("does not affect another address, and allows again in the next window", async () => {
    s.tetapan.semasa = tetapanUji({ had: { permulaan: 1, tetingkapMinit: 30 } });
    const t0 = Date.now();
    s.jam.nilai = t0;
    const ip = ipBaharu();
    expect(slugDari(await s.minta({ ip }))).not.toBe("");
    expect(lokasi(await s.minta({ ip }))).toContain("demo=had");
    expect(slugDari(await s.minta({ ip: ipBaharu() }))).not.toBe("");

    s.jam.nilai = t0 + 31 * 60_000;
    expect(slugDari(await s.minta({ ip }))).not.toBe("");
  });

  it("counts a reuse as a start", async () => {
    s.tetapan.semasa = tetapanUji({ had: { permulaan: 2, tetingkapMinit: 60 } });
    const ip = ipBaharu();
    const pertama = await s.minta({ ip });
    const kuki = kukiDariJawapan(pertama);
    expect(slugDari(await s.minta({ ip, kuki }))).toBe(slugDari(pertama));
    expect(lokasi(await s.minta({ ip, kuki }))).toContain("demo=had");
  });
});

describe("pengendaliMula: cap on live tenants", () => {
  it("refuses a new tenant at the cap with ?demo=penuh and clones nothing, but still reuses a tenant", async () => {
    const demo = await s.db.select().from(skema.demoOrganisasi);
    const hidup = demo.filter((d) => d.tamat_pada > Date.now()).length;
    s.tetapan.semasa = tetapanUji({ bilTenanMaks: hidup + 1 });
    const pertama = await s.minta({});
    expect(slugDari(pertama)).not.toBe("");

    const sebelum = await kiraanMula(s.db, false);
    const penuh = await s.minta({});
    expect(lokasi(penuh)).toBe("/ms/masuk?demo=penuh");
    expect(penuh.headers.getSetCookie()).toEqual([]);
    expect(await kiraanMula(s.db, false)).toEqual(sebelum);

    const guna = await s.minta({ kuki: kukiDariJawapan(pertama), butang: "guru" });
    expect(slugDari(guna)).toBe(slugDari(pertama));
  });

  it("counts only live tenants against the cap, and sweeps the expired one", async () => {
    const t0 = Date.now();
    s.jam.nilai = t0;
    s.tetapan.semasa = tetapanUji({ umurJam: 1 });
    const lama = await s.minta({});
    expect(await s.slugTenan()).toContain(slugDari(lama));

    const kemudian = t0 + 2 * MS_JAM; // the first tenant has expired now
    s.jam.nilai = kemudian;
    const hidup = (await s.db.select().from(skema.demoOrganisasi)).filter((d) => d.tamat_pada > kemudian).length;
    s.tetapan.semasa = tetapanUji({ umurJam: 1, bilTenanMaks: hidup + 1 });
    const baharu = await s.minta({});
    expect(slugDari(baharu)).not.toBe("");
    expect(slugDari(baharu)).not.toBe(slugDari(lama));
    expect(await s.slugTenan()).not.toContain(slugDari(lama));
  });
});
