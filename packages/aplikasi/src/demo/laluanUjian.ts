// Shared test body of the mounted start route `/api/demo/mula` and of the layout decision (demo task 14). Tests only.
// Each app calls `ujiLaluanMula` with ITS route module, its `lib/pelayan` and its own template seed, so the body is
// written once and no mock stands in for the database: the app opens its REAL database (a temp file, found through
// `RANGKA_DB_URL`) with the teras and app migrations, the real seed builds the template, and the route clones it.
// Invented data only. No default number of the demo settings is asserted: the button and the prefix come from the
// loaded settings.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Auth, BahagianDemoAplikasi, Db } from "@rangka/teras/pelayan";
import { skema } from "@rangka/teras/pelayan";
import { tandaDemoIkutSlugUji, templatDanAhliUji, tetapkanTamatDemoUji } from "@rangka/teras/ujian/demo";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { keputusanLayout } from "../keputusanLayout";
import { type KonfigAplikasi, pengepalaHttp } from "../konfig";
import { cariKonteksOrg } from "../konteksOrg";
import type { PenggunaSesi } from "../pelayan";
import type { LaluanMula } from "./laluan";
import { kukiDariJawapan, lokasi, mintaMula, rahsiaDemoUji, semakKepala } from "./mulaUjian";
import type { HasilTetapanDemo } from "./tetapan";

/** What the test needs from the app's `lib/pelayan`. */
export interface PelayanUjiLaluan {
  dapatDb: () => Promise<Db>;
  dapatAuth: () => Promise<Auth>;
  urlAsasAplikasi: () => string;
  tetapanDemoAplikasi: () => HasilTetapanDemo;
  demoAplikasi: BahagianDemoAplikasi;
}

export interface PilihanUjiLaluan {
  route: LaluanMula;
  pelayan: PelayanUjiLaluan;
  /** The real seed of the app's template (teras seed, app seed, `demo_templat` row) at the instant given. */
  semaiTemplat: (db: Db, sekarang: number) => Promise<unknown>;
}

const MASA_HAD = 120_000;
const LALUAN_MULA = "/api/demo/mula";

/** Does a Next `source` pattern match the path? Handles `:name`, `:name*` and raw `( … )` groups, which is all the app configs use. */
function cocokSumber(source: string, laluan: string): boolean {
  const corak = source.replace(/:\w+\*/g, ".*").replace(/:\w+/g, "[^/]+");
  return new RegExp(`^${corak}$`).test(laluan);
}

/**
 * The header rules Next will apply to the start route: the LAST `Cache-Control` rule that matches wins, because
 * config headers overwrite the route handler's. Written once; each app passes its own parsed `konfig`.
 */
export function ujiPengepalaMula(konfig: KonfigAplikasi): void {
  describe(`Cache-Control of ${LALUAN_MULA} (${konfig.nama})`, () => {
    it("the last matching Cache-Control rule is no-store", () => {
      const padan = pengepalaHttp(konfig)
        .filter((p) => cocokSumber(p.source, LALUAN_MULA))
        .flatMap((p) => p.headers.filter((h) => h.key.toLowerCase() === "cache-control"));
      expect(padan.length).toBeGreaterThan(0);
      expect(padan.at(-1)?.value).toBe("no-store");
    });
  });
}

export function ujiLaluanMula({ route, pelayan, semaiTemplat }: PilihanUjiLaluan): void {
  const aplikasi = pelayan.demoAplikasi.aplikasi;
  let folder = "";
  let db: Db;

  const asal = () => new URL(pelayan.urlAsasAplikasi()).origin;
  const butang = () => {
    const pertama = pelayan.tetapanDemoAplikasi().tetapan.butang[0];
    if (pertama === undefined) throw new Error("the demo settings list no button");
    return pertama.kunci;
  };
  const kiraan = async () => ({
    organisasi: (await db.select().from(skema.organisasi)).length,
    demoOrganisasi: (await db.select().from(skema.demoOrganisasi)).length,
    sesi: (await db.select().from(skema.sesi)).length,
  });
  const mulakan = (lokal = "ms") => route.POST(mintaMula({ asal: asal(), butang: butang(), lokal }));

  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), "rangka-laluan-demo-"));
    vi.stubEnv("RANGKA_DB_URL", `file:${join(folder, "ujian.db")}`);
    vi.stubEnv("RANGKA_DEMO_RAHSIA", rahsiaDemoUji);
    db = await pelayan.dapatDb();
    await semaiTemplat(db, Date.now());
  }, MASA_HAD);

  afterAll(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  describe(`POST /api/demo/mula (${aplikasi})`, { timeout: MASA_HAD }, () => {
    it("starts one demo tenant: 303 to the organisation, both cookies, no-store", async () => {
      const sebelum = await kiraan();
      const res = await mulakan("en");
      semakKepala(res);
      expect(res.status).toBe(303);
      expect(res.headers.getSetCookie()).toHaveLength(2);

      const slug = /^\/en\/o\/([^/?]+)$/.exec(lokasi(res))?.[1];
      expect(slug).toBeDefined();
      expect(slug?.startsWith(pelayan.tetapanDemoAplikasi().tetapan.awalanSlug)).toBe(true);

      const selepas = await kiraan();
      expect(selepas.organisasi).toBe(sebelum.organisasi + 1);
      expect(selepas.demoOrganisasi).toBe(sebelum.demoOrganisasi + 1);
      expect(selepas.sesi).toBe(sebelum.sesi + 1);
      const tanda = await tandaDemoIkutSlugUji(db, slug ?? "");
      expect(tanda?.aplikasi).toBe(aplikasi);
    });

    it.each(["GET", "HEAD", "PUT", "PATCH", "DELETE"])("%s answers 405 and creates nothing", async (kaedah) => {
      const sebelum = await kiraan();
      const kendali = route[kaedah as keyof LaluanMula];
      const res = await kendali(mintaMula({ kaedah, asal: asal(), butang: butang() }));
      semakKepala(res);
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("POST");
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(await kiraan()).toEqual(sebelum);
    });

    it("a foreign Origin answers 403 and creates nothing", async () => {
      const sebelum = await kiraan();
      const res = await route.POST(mintaMula({ asal: "http://evil.example", butang: butang(), lokal: "ms" }));
      semakKepala(res);
      expect(res.status).toBe(403);
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(await kiraan()).toEqual(sebelum);
    });
  });

  describe(`layout decision for an expired demo tenant (${aplikasi})`, { timeout: MASA_HAD }, () => {
    it("live tenant: its demo user may enter; expired: not found for that same user, cookie still held", async () => {
      const res = await mulakan();
      expect(res.status).toBe(303);
      const slug = /^\/ms\/o\/([^/?]+)$/.exec(lokasi(res))?.[1] ?? "";
      const auth = await pelayan.dapatAuth();
      const sesi = await auth.api.getSession({ headers: new Headers({ cookie: kukiDariJawapan(res) }) });
      expect(sesi).not.toBeNull();
      const pengguna: PenggunaSesi = {
        id: sesi?.user.id ?? "",
        name: sesi?.user.name ?? "",
        email: sesi?.user.email ?? "",
      };

      const hidup = await cariKonteksOrg(db, pengguna, slug, Date.now());
      expect(hidup.jenis).toBe("ok");
      expect(keputusanLayout(hidup, "ms", slug)).toEqual({ tindakan: "tunjuk" });

      // Expiry is read from the marker table: move `tamat_pada` into the past, change nothing else.
      await tetapkanTamatDemoUji(db, slug, Date.now() - 1000);

      const luput = await cariKonteksOrg(db, pengguna, slug, Date.now());
      expect(luput).toEqual({ jenis: "tiada-org" });
      expect(keputusanLayout(luput, "ms", slug)).toEqual({ tindakan: "tiada" });
      // The same decision as an unknown slug.
      const tiada = await cariKonteksOrg(db, pengguna, "slug-yang-tiada", Date.now());
      expect(keputusanLayout(tiada, "ms", slug)).toEqual(keputusanLayout(luput, "ms", slug));
    });

    it("a non-demo organisation (the template) is unaffected, whatever the clock says", async () => {
      const { slug, pengguna } = await templatDanAhliUji(db, aplikasi);

      const jauh = Date.now() + 10 * 365 * 86_400_000;
      for (const sekarang of [Date.now(), jauh]) {
        const konteks = await cariKonteksOrg(db, pengguna, slug, sekarang);
        expect(konteks.jenis).toBe("ok");
        expect(keputusanLayout(konteks, "ms", slug)).toEqual({ tindakan: "tunjuk" });
      }
    });
  });
}
