// Clone of the template organisation into a private demo tenant (demo R1, R2). Teras part only: the organisation, its
// settings, its members as new demo users, and the demo markers. The data of an app is copied by the registered
// `BahagianDemoAplikasi` of that app, inside the same transaction.
//
// Nothing here reads a clock or draws a random number: the instant, the random source and the id source are
// parameters (production passes `crypto.getRandomValues` and `randomUUID`).
// Never copied: `akaun` (so a demo user has no password), `sesi` (login sessions), `audit`, `pengesahan`.

import { asc, eq } from "drizzle-orm";
import type { Db } from "../db/sambung";
import { ahli, demoOrganisasi, demoPengguna, organisasi, pengguna, tetapan } from "../db/skema";
import type { Peranan } from "../peranan";
import { bacaTetapan } from "../tetapan/servis";
import { slugDemo } from "./slug";

const MS_JAM = 3_600_000;

/** The transaction object that `db.transaction` hands to its callback (accepted by every query builder). */
export type TxDemo = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** What the app part of a clone needs to know. */
export interface KonteksKlon {
  templatOrgId: string;
  baharuOrgId: string;
  /** IANA zone of the template organisation (and so of the copy, whose settings are the same). */
  zon: string;
  /** `sekarang - templat.disemaiPada` in epoch ms. Each app decides how to apply it (Hadir: exact; Tempah: whole local days). */
  delta: number;
  /** The clone instant (epoch ms), the same `sekarang` the clone was started with. */
  sekarang: number;
  /** The instant the template's relative times were seeded (`demo_templat.disemai_pada`, epoch ms). */
  disemaiPada: number;
  /** Template user id to new user id, for every member of the template. A user outside this map is not a member. */
  peta: { pengguna: Map<string, string> };
  /** A new unique id (the same source that named the organisation and the users). */
  baruId: () => string;
}

/** Registration point of an app: how its rows are cloned and how they are removed again. */
export interface BahagianDemoAplikasi {
  /** Value of `demo_templat.aplikasi` and `demo_organisasi.aplikasi` for this app. This is also its DEFAULT template key. */
  aplikasi: string;
  /**
   * Keys of the other templates this app owns (the `templat` of its demo buttons). The default template (key =
   * `aplikasi`) is always owned and need not be listed. Absent: the app owns only its default template.
   */
  templat?: readonly string[];
  /** Copy the app rows of the template into the new organisation. Runs inside the clone transaction. */
  klon(tx: TxDemo, ctx: KonteksKlon): Promise<void>;
  /** Delete every app row of these organisations, children first. Selects by organisation id only, never by slug. */
  padam(tx: TxDemo, organisasiIds: string[]): Promise<void>;
}

export interface PilihanKlon {
  /** The template of the app: its organisation and the instant its relative times were seeded (`demo_templat`). */
  templat: { organisasiId: string; disemaiPada: number };
  /** Template key written to `demo_organisasi.templat`. Default: the app name (`bahagian.aplikasi`). */
  kunciTemplat?: string;
  /** The current instant in epoch ms (injected). */
  sekarang: number;
  /** Fills and returns that many random bytes from a cryptographically secure source (used for the slug). */
  rawak: (bait: number) => Uint8Array;
  /** A new unique id. */
  baruId: () => string;
  /** Values from the demo settings. */
  tetapan: { awalanSlug: string; panjangRawakByte: number; umurJam: number; domainEmel: string };
  bahagian: BahagianDemoAplikasi;
}

export interface HasilKlon {
  organisasiId: string;
  slug: string;
  /** New user ids by role, in the creation order of the template memberships (the first of a role is its demo user). */
  pengguna: Map<Peranan, string[]>;
  tamatPada: number;
}

/**
 * Create one demo tenant from the template in ONE write transaction. If anything throws (including the app part),
 * the transaction rolls back and nothing is left behind.
 */
export function klonTenan(db: Db, pilihan: PilihanKlon): Promise<HasilKlon> {
  return db.transaction((tx) => klonDalamTx(tx, pilihan));
}

/**
 * The same clone inside a transaction the caller already holds (the demo start does the sweep, the cap check and the
 * clone as one write step). If it throws, the caller's transaction must roll back.
 */
export async function klonDalamTx(tx: TxDemo, pilihan: PilihanKlon): Promise<HasilKlon> {
  const { templat, sekarang, rawak, baruId, tetapan: tp, bahagian } = pilihan;

  const [asal] = await tx
    .select({ nama: organisasi.nama })
    .from(organisasi)
    .where(eq(organisasi.id, templat.organisasiId))
    .limit(1);
  if (asal === undefined) throw new Error("Demo template organisation not found");

  const { zonMasa } = await bacaTetapan(tx, templat.organisasiId);
  const [barisTetapan] = await tx
    .select({ data: tetapan.data })
    .from(tetapan)
    .where(eq(tetapan.organisasi_id, templat.organisasiId))
    .limit(1);
  const ahliAsal = await tx
    .select({ id: pengguna.id, nama: pengguna.name, peranan: ahli.peranan, dicipta: ahli.dicipta_pada })
    .from(ahli)
    .innerJoin(pengguna, eq(pengguna.id, ahli.pengguna_id))
    .where(eq(ahli.organisasi_id, templat.organisasiId))
    .orderBy(asc(ahli.dicipta_pada), asc(pengguna.id));

  // 1. Organisation, settings and the demo marker.
  const baharuOrgId = baruId();
  const slug = slugDemo(tp.awalanSlug, tp.panjangRawakByte, rawak);
  const tamatPada = sekarang + tp.umurJam * MS_JAM;
  await tx.insert(organisasi).values({ id: baharuOrgId, slug, nama: asal.nama, dicipta_pada: new Date(sekarang) });
  if (barisTetapan !== undefined) {
    await tx.insert(tetapan).values({
      organisasi_id: baharuOrgId,
      data: barisTetapan.data,
      dikemas_kini_pada: new Date(sekarang),
    });
  }
  await tx.insert(demoOrganisasi).values({
    organisasi_id: baharuOrgId,
    aplikasi: bahagian.aplikasi,
    templat: pilihan.kunciTemplat ?? bahagian.aplikasi,
    dicipta_pada: sekarang,
    tamat_pada: tamatPada,
  });

  // 2. Members as new demo users. No `akaun` row: nobody can sign in to them with a password.
  const petaPengguna = new Map<string, string>();
  const ikutPeranan = new Map<Peranan, string[]>();
  const baris = ahliAsal.map((a) => {
    const id = baruId();
    petaPengguna.set(a.id, id);
    ikutPeranan.set(a.peranan, [...(ikutPeranan.get(a.peranan) ?? []), id]);
    return { ...a, idBaharu: id };
  });
  if (baris.length > 0) {
    const masa = new Date(sekarang);
    await tx.insert(pengguna).values(
      baris.map((b) => ({
        id: b.idBaharu,
        name: b.nama,
        email: `${b.idBaharu}@${tp.domainEmel}`,
        emailVerified: true,
        createdAt: masa,
        updatedAt: masa,
      })),
    );
    // The membership keeps the creation time of the template's, so the order of the template carries over.
    await tx.insert(ahli).values(
      baris.map((b) => ({
        organisasi_id: baharuOrgId,
        pengguna_id: b.idBaharu,
        peranan: b.peranan,
        dicipta_pada: b.dicipta,
      })),
    );
    await tx
      .insert(demoPengguna)
      .values(baris.map((b) => ({ pengguna_id: b.idBaharu, organisasi_id: baharuOrgId, peranan: b.peranan })));
  }

  // 3. The app part.
  await bahagian.klon(tx, {
    templatOrgId: templat.organisasiId,
    baharuOrgId,
    zon: zonMasa,
    delta: sekarang - templat.disemaiPada,
    sekarang,
    disemaiPada: templat.disemaiPada,
    peta: { pengguna: petaPengguna },
    baruId,
  });

  return { organisasiId: baharuOrgId, slug, pengguna: ikutPeranan, tamatPada };
}
