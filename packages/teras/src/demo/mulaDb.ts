// Database steps of the demo start (demo design "Start handler", steps 4 to 6). The HTTP handler is in
// `@rangka/aplikasi/demo/pelayan`; it has no drizzle dependency, so every query it needs lives here.
//
// - cariTemplat        the template of an app (`demo_templat`), the one lookup the sweep and the reset script use too
// - cariTenanHidup     the live demo tenant of this app that a user belongs to (reuse, step 4)
// - mulaTenanBaharu    step 5: sweep, cap, clone, choice of the demo user and the audit entry in ONE transaction
// - pilihPenggunaDemo  step 6: the demo user of a role in a tenant
// - tenanDemoLuput     the layout check: is this organisation a demo tenant past its expiry

import { and, asc, eq, gt, lte, sql } from "drizzle-orm";
import { catatAudit, type DbInsert, type DbSelect } from "../audit";
import type { Db } from "../db/sambung";
import { ahli, demoOrganisasi, demoPengguna, demoTemplat, organisasi } from "../db/skema";
import type { Peranan } from "../peranan";
import { bersihLuputTx } from "./bersih";
import { semakPenuh } from "./had";
import { type BahagianDemoAplikasi, klonDalamTx } from "./klon";

/** A demo tenant as the start needs it. */
export interface TenanDemo {
  organisasiId: string;
  slug: string;
  /** Expiry instant, epoch ms (`demo_organisasi.tamat_pada`). */
  tamatPada: number;
}

/** The app has no `demo_templat` row: the seed or the reset script has not run. */
export class RalatTemplatDemo extends Error {
  constructor(aplikasi: string) {
    super(`demo template of "${aplikasi}" is missing: run the reset script (pnpm demo:set-semula)`);
    this.name = "RalatTemplatDemo";
  }
}

/** The template row of a template key (`demo_templat.aplikasi`; the default template of an app has the app name as key). */
export async function cariTemplat(
  db: DbSelect,
  aplikasi: string,
): Promise<{ organisasiId: string; disemaiPada: number }> {
  const [baris] = await db
    .select({ organisasiId: demoTemplat.organisasi_id, disemaiPada: demoTemplat.disemai_pada })
    .from(demoTemplat)
    .where(eq(demoTemplat.aplikasi, aplikasi))
    .limit(1);
  if (baris === undefined) throw new RalatTemplatDemo(aplikasi);
  return baris;
}

/**
 * The live demo tenant (`tamat_pada > sekarang`) of `aplikasi` AND template `templat` that this user is a demo user of,
 * or `null` when the user is not a demo user, belongs to another app's tenant or another template's tenant, or the
 * tenant has expired. A tenant row with a NULL `templat` (written before the column existed) counts as the app's default
 * template, so it matches only `templat === aplikasi`. The marker tables decide, never a slug.
 */
export async function cariTenanHidup(
  db: DbSelect,
  p: { aplikasi: string; templat: string; penggunaId: string; sekarang: number },
): Promise<TenanDemo | null> {
  const [baris] = await db
    .select({
      organisasiId: demoOrganisasi.organisasi_id,
      slug: organisasi.slug,
      tamatPada: demoOrganisasi.tamat_pada,
    })
    .from(demoPengguna)
    .innerJoin(demoOrganisasi, eq(demoOrganisasi.organisasi_id, demoPengguna.organisasi_id))
    .innerJoin(organisasi, eq(organisasi.id, demoOrganisasi.organisasi_id))
    .where(
      and(
        eq(demoPengguna.pengguna_id, p.penggunaId),
        eq(demoOrganisasi.aplikasi, p.aplikasi),
        sql`coalesce(${demoOrganisasi.templat}, ${demoOrganisasi.aplikasi}) = ${p.templat}`,
        gt(demoOrganisasi.tamat_pada, p.sekarang),
      ),
    )
    .limit(1);
  return baris ?? null;
}

/**
 * True when the organisation carries the demo marker AND its expiry has passed (`tamat_pada <= sekarang`). A non-demo
 * organisation and a live demo tenant give false. The marker table decides, never the slug (demo R4: an expired tenant
 * is refused at once, before the sweep has removed it).
 */
export async function tenanDemoLuput(db: DbSelect, organisasiId: string, sekarang: number): Promise<boolean> {
  const [baris] = await db
    .select({ id: demoOrganisasi.organisasi_id })
    .from(demoOrganisasi)
    .where(and(eq(demoOrganisasi.organisasi_id, organisasiId), lte(demoOrganisasi.tamat_pada, sekarang)))
    .limit(1);
  return baris !== undefined;
}

/**
 * The demo user of a role in a tenant: the member with that role who is first by creation order of the membership
 * (the clone keeps the creation time of the template's membership, so this is the template's own `pentadbir@` or
 * `staf@`, not the jury member that the seed adds later), ties broken by user id. Only users with a `demo_pengguna`
 * row can be chosen. `null` when the tenant has no such member.
 */
export async function pilihPenggunaDemo(db: DbSelect, organisasiId: string, peranan: Peranan): Promise<string | null> {
  const [baris] = await db
    .select({ id: ahli.pengguna_id })
    .from(ahli)
    .innerJoin(demoPengguna, eq(demoPengguna.pengguna_id, ahli.pengguna_id))
    .where(and(eq(ahli.organisasi_id, organisasiId), eq(ahli.peranan, peranan)))
    .orderBy(asc(ahli.dicipta_pada), asc(ahli.pengguna_id))
    .limit(1);
  return baris?.id ?? null;
}

/** Append `demo.mula` under the tenant. Holds no address, hash or slug. */
export function catatMulaDemo(
  db: DbInsert,
  p: { organisasiId: string; penggunaId: string; aplikasi: string; peranan: Peranan; baharu: boolean },
): Promise<void> {
  return catatAudit(db, {
    organisasiId: p.organisasiId,
    aktorId: p.penggunaId,
    tindakan: "demo.mula",
    sasaran: `demo:${p.aplikasi}`,
    butiran: { aplikasi: p.aplikasi, peranan: p.peranan, baharu: p.baharu },
  });
}

export interface PilihanTenanBaharu {
  templat: { organisasiId: string; disemaiPada: number };
  /** Key of that template (its `demo_templat.aplikasi`), written to `demo_organisasi.templat`. Default: the app name. */
  kunciTemplat?: string;
  bahagian: BahagianDemoAplikasi;
  sekarang: number;
  rawak: (bait: number) => Uint8Array;
  baruId: () => string;
  /** Values from the demo settings. */
  tetapan: { awalanSlug: string; panjangRawakByte: number; umurJam: number; domainEmel: string; bilTenanMaks: number };
  /** Role of the button pressed. */
  peranan: Peranan;
}

export type HasilTenanBaharu = { jenis: "penuh" } | { jenis: "ok"; tenan: TenanDemo; penggunaId: string };

/**
 * Step 5 as ONE write transaction: sweep the expired tenants of the app, refuse at the cap, clone the template, pick the
 * demo user of the role and append `demo.mula` `{ baharu: true }`. Anything thrown rolls the whole step back, so no
 * organisation, user or audit row is left behind. `penuh` keeps the sweep (the cap is checked after it).
 */
export function mulaTenanBaharu(db: Db, p: PilihanTenanBaharu): Promise<HasilTenanBaharu> {
  const { bahagian, sekarang, peranan } = p;
  return db.transaction(async (tx): Promise<HasilTenanBaharu> => {
    await bersihLuputTx(tx, { bahagian, sekarang });
    const penuh = await semakPenuh(tx, {
      aplikasi: bahagian.aplikasi,
      sekarang,
      bilTenanMaks: p.tetapan.bilTenanMaks,
    });
    if (penuh.jenis === "penuh") return { jenis: "penuh" };

    const klon = await klonDalamTx(tx, {
      templat: p.templat,
      ...(p.kunciTemplat === undefined ? {} : { kunciTemplat: p.kunciTemplat }),
      sekarang,
      rawak: p.rawak,
      baruId: p.baruId,
      tetapan: p.tetapan,
      bahagian,
    });
    const penggunaId = await pilihPenggunaDemo(tx, klon.organisasiId, peranan);
    if (penggunaId === null) throw new Error(`demo tenant has no member with the role "${peranan}"`);
    await catatMulaDemo(tx, {
      organisasiId: klon.organisasiId,
      penggunaId,
      aplikasi: bahagian.aplikasi,
      peranan,
      baharu: true,
    });
    return {
      jenis: "ok",
      tenan: { organisasiId: klon.organisasiId, slug: klon.slug, tamatPada: klon.tamatPada },
      penggunaId,
    };
  });
}
