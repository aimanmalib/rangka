// Shared setup of the demo start tests (demo task 13). Tests only. Invented data only.
// The template is built by the REAL teras seed (`semaiTerasPenuh`: both organisations of `benih.json` and the jury
// member, who is also a pentadbir of the template and is created after its own members). The app part clones nothing,
// because `@rangka/aplikasi` cannot depend on an app package; the app parts have their own clone tests.
// No default of the demo settings is asserted: every test passes its own small values.

import { peerDariXff } from "@rangka/teras";
import { type BahagianDemoAplikasi, ciptaAuth, type Db, skema } from "@rangka/teras/pelayan";
import { dbUjian } from "@rangka/teras/ujian";
import { bahagianUji, ciptaRawakUjian, semaiTerasPenuh } from "@rangka/teras/ujian/demo";
import { expect } from "vitest";
import { pengendaliMula } from "./mula";
import { type TetapanDemo, tetapanDemo } from "./tetapan";

export const urlAsasMula = "http://localhost";
export const aplikasiUji = "ujian";
export const slugTemplatUji = "sk-cempaka-biru";
const rahsiaAuth = "kunci-rahsia-ujian-mula-demo-32-watak-sah!";
/** The secret of the demo rate-limit hash (at least the minimum of `demo.lalai.json`). */
export const rahsiaDemoUji = "rahsia-demo-ujian-mula-0123456789-abcdef";

export type Override = Partial<Omit<TetapanDemo, "had">> & { had?: { permulaan: number; tetingkapMinit: number } };

/**
 * The settings of a test: the defaults with these values laid over them and the secret present.
 * Pass `null` for "no secret" (`undefined` would trigger the default parameter and keep the valid secret).
 */
export function tetapanUji(override: Override = {}, rahsia: string | null = rahsiaDemoUji) {
  return tetapanDemo({
    konfig: { tetapan: { tetapanDemo: { awalanSlug: "uji-", umurJam: 2, bilTenanMaks: 1000, ...override } } },
    env: rahsia === null ? {} : { RANGKA_DEMO_RAHSIA: rahsia },
    log: () => {},
  });
}

export const slugTemplatLain = "rumah-hantu-bukit-kabus";

/**
 * `templatLain`: the key of a second template of the app (a button names it). Its `demo_templat` row points at the
 * second seeded organisation (`slugTemplatLain`, another name and settings than the default template) and the app part
 * lists it as owned.
 */
export async function sediaMula(
  opsyen: { aplikasi?: string; bahagian?: BahagianDemoAplikasi; templatLain?: string } = {},
) {
  const db = await dbUjian();
  await semaiTerasPenuh(db, { rahsia: rahsiaAuth });
  const [templat] = (await db.select().from(skema.organisasi)).filter((o) => o.slug === slugTemplatUji);
  if (templat === undefined) throw new Error("the seed did not create the template organisation");
  await db
    .insert(skema.demoTemplat)
    .values({ aplikasi: aplikasiUji, organisasi_id: templat.id, disemai_pada: Date.now() - 3_600_000 });
  let templatLainId: string | null = null;
  if (opsyen.templatLain !== undefined) {
    const lain = (await db.select().from(skema.organisasi)).find((o) => o.slug === slugTemplatLain);
    if (lain === undefined) throw new Error("the seed did not create the second template organisation");
    templatLainId = lain.id;
    await db
      .insert(skema.demoTemplat)
      .values({ aplikasi: opsyen.templatLain, organisasi_id: lain.id, disemai_pada: Date.now() - 3_600_000 });
  }

  const auth = ciptaAuth(db, { rahsia: rahsiaAuth, urlAsas: urlAsasMula, namaKuki: "ujian" });
  const aplikasiMula = opsyen.aplikasi ?? aplikasiUji;
  const bahagian = {
    ...(opsyen.bahagian ?? bahagianUji(aplikasiMula)),
    ...(opsyen.templatLain === undefined ? {} : { templat: [opsyen.templatLain] }),
  };
  const pengendali = buatPengendali(db, auth, { aplikasi: aplikasiMula, bahagian });

  /** Start, and check the headers every response of the handler must carry. */
  const minta = async (p: PilihanMinta = {}) => {
    const res = await pengendali.mula(mintaMula(p));
    semakKepala(res);
    return res;
  };
  const sesiDari = (kuki: string) => auth.api.getSession({ headers: new Headers({ cookie: kuki }) });
  /** Slugs of every demo tenant (by the marker table), live or not. */
  const slugTenan = async () => {
    const demo = await db.select().from(skema.demoOrganisasi);
    const org = await db.select().from(skema.organisasi);
    return org.filter((o) => demo.some((d) => d.organisasi_id === o.id)).map((o) => o.slug);
  };
  return { db, auth, templatId: templat.id, templatLainId, ...pengendali, minta, sesiDari, slugTenan };
}

/** Every response of the handler, whatever its status, is never cached and never indexed. */
export function semakKepala(res: Response): void {
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get("x-robots-tag")).toBe("noindex");
}

export const lokasi = (res: Response): string => res.headers.get("location") ?? "";

/** The tenant slug of a `/<lokal>/o/<slug>` redirect, or "" for any other response. */
export const slugDari = (res: Response): string => /^\/(?:ms|en)\/o\/([^/?]+)$/.exec(lokasi(res))?.[1] ?? "";

/** The handler with a controllable clock and settings. `jam.nilai` null means the real clock. */
function buatPengendali(
  db: Db,
  auth: ReturnType<typeof ciptaAuth>,
  opsyen: { aplikasi?: string; bahagian?: BahagianDemoAplikasi },
) {
  const jam: { nilai: number | null } = { nilai: null };
  const tetapan = { semasa: tetapanUji() };
  const aplikasi = opsyen.aplikasi ?? aplikasiUji;
  const mula = pengendaliMula({
    aplikasi,
    dapatAuth: async () => auth,
    dapatDb: async () => db,
    tetapan: () => tetapan.semasa,
    bahagian: opsyen.bahagian ?? bahagianUji(aplikasi),
    urlAsas: urlAsasMula,
    sekarang: () => new Date(jam.nilai ?? Date.now()),
    rawak: ciptaRawakUjian(7),
    peer: (r) => peerDariXff(r.headers.get("x-forwarded-for")),
  });
  return { mula, jam, tetapan };
}

export interface PilihanMinta {
  butang?: string | null;
  lokal?: string;
  kuki?: string;
  /** `undefined` = the app's own origin; `null` = no Origin header; a string = that Origin header. */
  asal?: string | null;
  referer?: string;
  ip?: string;
  kaedah?: string;
}

let nombor = 0;
/** An address no other call of this process used (a documentation range, so it is never in the trusted list). */
export function ipBaharu(): string {
  nombor += 1;
  return `203.0.${Math.floor(nombor / 250) % 250}.${(nombor % 250) + 1}`;
}

export function mintaMula(p: PilihanMinta = {}): Request {
  const kaedah = p.kaedah ?? "POST";
  const kepala = new Headers({ "x-forwarded-for": p.ip ?? ipBaharu() });
  const asal = p.asal === undefined ? urlAsasMula : p.asal;
  if (asal !== null) kepala.set("origin", asal);
  if (p.referer !== undefined) kepala.set("referer", p.referer);
  if (p.kuki !== undefined) kepala.set("cookie", p.kuki);
  const ada = kaedah !== "GET" && kaedah !== "HEAD";
  if (ada) kepala.set("content-type", "application/x-www-form-urlencoded");
  const borang = new URLSearchParams();
  if (p.butang !== null) borang.set("butang", p.butang ?? "admin");
  if (p.lokal !== undefined) borang.set("lokal", p.lokal);
  return new Request(`${urlAsasMula}/api/demo/mula`, {
    method: kaedah,
    headers: kepala,
    ...(ada ? { body: borang } : {}),
  });
}

/** The `Cookie` request header that a browser would send back after this response. */
export function kukiDariJawapan(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

/** Row counts of the tables a refused or failed start must leave alone. */
export async function kiraanMula(db: Db, termasukHad = true) {
  return {
    organisasi: (await db.select().from(skema.organisasi)).length,
    pengguna: (await db.select().from(skema.pengguna)).length,
    sesi: (await db.select().from(skema.sesi)).length,
    audit: (await db.select().from(skema.audit)).length,
    demoOrganisasi: (await db.select().from(skema.demoOrganisasi)).length,
    demoPengguna: (await db.select().from(skema.demoPengguna)).length,
    ...(termasukHad ? { demoHad: (await db.select().from(skema.demoHad)).length } : {}),
  };
}

/** Role and organisation of a user (every membership; a demo user has exactly one). */
export async function keahlian(db: Db, penggunaId: string) {
  return (await db.select().from(skema.ahli)).filter((a) => a.pengguna_id === penggunaId);
}
