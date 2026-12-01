// Join the scanned demo sesi (demo R11, design J10). Free of next/*.
//
// The check-in address on the projector of a demo copy is `/<lokal>/o/<slug>/hadir/<id>`. A phone without a cookie
// that opens it is sent to sign-in with `ke` set; these three functions decide whether that `ke` names a sesi of a
// LIVE Hadir demo copy and which `pengguna` demo user the phone may become there.
//
// - uraiKeSertai    pure: the one shape of `ke` that is accepted, nothing else
// - cariSertai      the marker tables decide (never the slug alone): live copy of Hadir, not the template, owns the sesi
// - pilihAhliSertai a `pengguna` demo user of that copy, never a `pentadbir` or `staf`

import { type Lokaliti, lokaliti } from "@rangka/teras";
import { cariTemplat, type Db, pilihPenggunaDemo, RalatTemplatDemo, skema } from "@rangka/teras/pelayan";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { jangkaan, kehadiran, sesiHadir } from "../db/skema";
import { aplikasiTemplatHadir } from "./index";

export interface KeSertai {
  lokal: Lokaliti;
  slug: string;
  sesiId: string;
}

export interface HasilSertai extends KeSertai {
  organisasiId: string;
  /** Expiry of the tenant, epoch ms. */
  tamatPada: number;
  /** Rebuilt from the parsed parts, never the raw `ke`. */
  laluan: string;
}

// The whole string must match: a query, a fragment, an extra segment, `//host`, `/\host` and `%2F` all fail.
const corakKe = new RegExp(`^/(${lokaliti.join("|")})/o/([A-Za-z0-9-]+)/hadir/([A-Za-z0-9-]+)$`);

const adalahLokaliti = (v: string): v is Lokaliti => (lokaliti as readonly string[]).includes(v);

/** Parse `ke`. Pure. `null` for anything but exactly `/<lokal>/o/<slug>/hadir/<id>`. */
export function uraiKeSertai(ke: string | null): KeSertai | null {
  if (ke === null) return null;
  const padan = corakKe.exec(ke);
  const lokal = padan?.[1];
  const slug = padan?.[2];
  const sesiId = padan?.[3];
  if (lokal === undefined || slug === undefined || sesiId === undefined || !adalahLokaliti(lokal)) return null;
  return { lokal, slug, sesiId };
}

/**
 * The live Hadir demo copy and sesi that `ke` names, or `null`. The organisation must carry the `demo_organisasi`
 * marker of Hadir with an expiry after `sekarang`, must not be the organisation of the Hadir `demo_templat` row, and
 * must own the sesi (any status). A missing template row also gives `null` (the sign-in page must not fail).
 */
export async function cariSertai(db: Db, p: { ke: string | null; sekarang: number }): Promise<HasilSertai | null> {
  const urai = uraiKeSertai(p.ke);
  if (urai === null) return null;

  let templatId: string;
  try {
    templatId = (await cariTemplat(db, aplikasiTemplatHadir)).organisasiId;
  } catch (e) {
    if (e instanceof RalatTemplatDemo) return null;
    throw e;
  }

  const [baris] = await db
    .select({ organisasiId: skema.organisasi.id, tamatPada: skema.demoOrganisasi.tamat_pada })
    .from(skema.organisasi)
    .innerJoin(skema.demoOrganisasi, eq(skema.demoOrganisasi.organisasi_id, skema.organisasi.id))
    .innerJoin(sesiHadir, eq(sesiHadir.organisasi_id, skema.organisasi.id))
    .where(
      and(
        eq(skema.organisasi.slug, urai.slug),
        eq(skema.demoOrganisasi.aplikasi, aplikasiTemplatHadir),
        gt(skema.demoOrganisasi.tamat_pada, p.sekarang),
        eq(sesiHadir.id, urai.sesiId),
      ),
    )
    .limit(1);
  if (baris === undefined || baris.organisasiId === templatId) return null;

  return {
    ...urai,
    organisasiId: baris.organisasiId,
    tamatPada: baris.tamatPada,
    laluan: `/${urai.lokal}/o/${urai.slug}/hadir/${urai.sesiId}`,
  };
}

/**
 * The demo user to sign in as. First choice: a `pengguna` demo user of the organisation who is on the expected list of
 * the sesi and has no kehadiran in it (first by membership creation time, then by user id), so a second phone lands
 * on someone who still has to check in. Otherwise the first `pengguna` demo user. `null` when the copy has none.
 * The role is filtered in the query: a `pentadbir` or `staf` can never be returned.
 */
export async function pilihAhliSertai(db: Db, organisasiId: string, sesiId: string): Promise<string | null> {
  const [belum] = await db
    .select({ id: skema.ahli.pengguna_id })
    .from(jangkaan)
    .innerJoin(
      skema.ahli,
      and(eq(skema.ahli.organisasi_id, jangkaan.organisasi_id), eq(skema.ahli.pengguna_id, jangkaan.pengguna_id)),
    )
    .innerJoin(
      skema.demoPengguna,
      and(
        eq(skema.demoPengguna.pengguna_id, jangkaan.pengguna_id),
        eq(skema.demoPengguna.organisasi_id, jangkaan.organisasi_id),
      ),
    )
    .leftJoin(kehadiran, and(eq(kehadiran.sesi_id, jangkaan.sesi_id), eq(kehadiran.pengguna_id, jangkaan.pengguna_id)))
    .where(
      and(
        eq(jangkaan.organisasi_id, organisasiId),
        eq(jangkaan.sesi_id, sesiId),
        eq(skema.ahli.peranan, "pengguna"),
        isNull(kehadiran.id),
      ),
    )
    .orderBy(asc(skema.ahli.dicipta_pada), asc(skema.ahli.pengguna_id))
    .limit(1);
  if (belum !== undefined) return belum.id;
  return pilihPenggunaDemo(db, organisasiId, "pengguna");
}
