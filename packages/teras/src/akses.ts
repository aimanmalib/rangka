import { and, eq } from "drizzle-orm";
import type { Db } from "./db/sambung";
import { ahli } from "./db/skema";
import type { Peranan } from "./peranan";

// ---------------------------------------------------------------------------
// RalatAkses — thrown when a user is not authorised
// ---------------------------------------------------------------------------

export class RalatAkses extends Error {
  readonly kunci = "ralat.tiadaAkses" as const;

  constructor(mesej = "ralat.tiadaAkses") {
    super(mesej);
    this.name = "RalatAkses";
  }
}

// ---------------------------------------------------------------------------
// perananAhli — look up the role for a member, or null if not a member
// ---------------------------------------------------------------------------

export async function perananAhli(
  db: Pick<Db, "select">,
  organisasiId: string,
  penggunaId: string,
): Promise<Peranan | null> {
  const baris = await db
    .select({ peranan: ahli.peranan })
    .from(ahli)
    .where(and(eq(ahli.organisasi_id, organisasiId), eq(ahli.pengguna_id, penggunaId)))
    .limit(1);

  if (baris.length === 0) return null;

  const baris0 = baris[0];
  if (baris0 === undefined) return null;

  return baris0.peranan as Peranan;
}

// ---------------------------------------------------------------------------
// pastikanDibenarkan — member's role if `semak` accepts it, or throw
// ---------------------------------------------------------------------------

// Looks up the role; a non-member or a refused role both throw the same RalatAkses.
// `semak` runs once, and only for a member.
export async function pastikanDibenarkan(
  db: Pick<Db, "select">,
  organisasiId: string,
  aktorId: string,
  semak: (peranan: Peranan) => boolean,
): Promise<Peranan> {
  const peranan = await perananAhli(db, organisasiId, aktorId);

  if (peranan === null || !semak(peranan)) {
    throw new RalatAkses();
  }

  return peranan;
}

// ---------------------------------------------------------------------------
// pastikanPeranan — assert that the user has an allowed role, or throw
// ---------------------------------------------------------------------------

export async function pastikanPeranan(
  db: Pick<Db, "select">,
  organisasiId: string,
  penggunaId: string,
  dibenarkan: readonly Peranan[],
): Promise<Peranan> {
  return pastikanDibenarkan(db, organisasiId, penggunaId, (p) => dibenarkan.includes(p));
}
