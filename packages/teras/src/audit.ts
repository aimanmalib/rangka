import { desc, eq } from "drizzle-orm";
import type { Db } from "./db/sambung";
import { audit } from "./db/skema";

// ---------------------------------------------------------------------------
// Minimal structural type satisfied by both Db and drizzle transactions.
// Using Pick<Db, …> gives us the right method signature from the concrete type.
// ---------------------------------------------------------------------------

/** Accepts Db and drizzle transaction objects (both expose .insert). */
export type DbInsert = Pick<Db, "insert">;

/** Accepts Db and drizzle transaction objects (both expose .select). */
export type DbSelect = Pick<Db, "select">;

// ---------------------------------------------------------------------------
// Input for a new audit entry
// ---------------------------------------------------------------------------

export interface MasukAudit {
  organisasiId: string;
  /** Nullable — system-generated events have no actor */
  aktorId?: string | null;
  tindakan: string;
  sasaran: string;
  butiran?: Record<string, unknown> | null;
}

// ---------------------------------------------------------------------------
// catatAudit — append one immutable audit entry
// R6: no update or delete — only insert.
// ---------------------------------------------------------------------------

export async function catatAudit(db: DbInsert, masuk: MasukAudit): Promise<void> {
  await db.insert(audit).values({
    organisasi_id: masuk.organisasiId,
    aktor_id: masuk.aktorId ?? null,
    tindakan: masuk.tindakan,
    sasaran: masuk.sasaran,
    butiran: masuk.butiran ?? null,
    pada: new Date(),
  });
}

// ---------------------------------------------------------------------------
// senaraiAudit — read audit entries newest-first, limited to `had` rows
// R6: read-only; no mutation here.
// ---------------------------------------------------------------------------

export async function senaraiAudit(db: DbSelect, organisasiId: string, had: number) {
  return db.select().from(audit).where(eq(audit.organisasi_id, organisasiId)).orderBy(desc(audit.pada)).limit(had);
}
