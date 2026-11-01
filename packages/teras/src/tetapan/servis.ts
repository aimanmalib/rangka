import { eq } from "drizzle-orm";
import { pastikanPeranan } from "../akses";
import { catatAudit } from "../audit";
import type { Db } from "../db/sambung";
import { tetapan } from "../db/skema";
import type { Tetapan } from "./skema";
import { skemaTetapan, tetapanLalai } from "./skema";

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------

export interface RalatMedan {
  medan: string;
  kunci: string;
}

export type HasilSimpan = { ok: true; tetapan: Tetapan } | { ok: false; ralat: RalatMedan[] };

// ---------------------------------------------------------------------------
// bacaTetapan
// Merge stored JSON with defaults field-by-field; invalid stored fields fall
// back silently to the default value — never throw.
// ---------------------------------------------------------------------------

export async function bacaTetapan(db: Pick<Db, "select">, organisasiId: string): Promise<Tetapan> {
  const baris = await db
    .select({ data: tetapan.data })
    .from(tetapan)
    .where(eq(tetapan.organisasi_id, organisasiId))
    .limit(1);

  if (baris.length === 0 || baris[0] === undefined) {
    return structuredClone(tetapanLalai);
  }

  const stored = baris[0].data;

  // Deep-merge: parse each top-level key independently so a single corrupt
  // field doesn't discard the rest of the stored settings.
  const merged: Record<string, unknown> = { ...tetapanLalai };

  for (const kunci of Object.keys(tetapanLalai) as (keyof Tetapan)[]) {
    if (!(kunci in stored)) continue;

    const subset = { ...tetapanLalai, [kunci]: (stored as Record<string, unknown>)[kunci] };
    const hasil = skemaTetapan.safeParse(subset);
    if (hasil.success) {
      merged[kunci] = hasil.data[kunci];
    }
    // else: keep the default (already in merged)
  }

  // Final parse — at this point merged should be valid because we only
  // accepted individually-valid fields. Use defaults as the safe fallback.
  const final = skemaTetapan.safeParse(merged);
  return final.success ? final.data : structuredClone(tetapanLalai);
}

// ---------------------------------------------------------------------------
// simpanTetapan
// Requires pentadbir role. Validates input, upserts, writes audit entry —
// all inside one transaction.
// ---------------------------------------------------------------------------

export async function simpanTetapan(
  db: Db,
  params: {
    organisasiId: string;
    aktorId: string;
    data: unknown;
  },
): Promise<HasilSimpan> {
  // 1. Authorisation — throws RalatAkses if not pentadbir
  await pastikanPeranan(db, params.organisasiId, params.aktorId, ["pentadbir"]);

  // 2. Validation
  const pengesahan = skemaTetapan.safeParse(params.data);
  if (!pengesahan.success) {
    const ralat: RalatMedan[] = pengesahan.error.issues.map((isu) => ({
      medan: isu.path.join(".") || "umum",
      kunci: isu.message,
    }));
    return { ok: false, ralat };
  }

  const baharu = pengesahan.data;

  // 3. Determine changed top-level keys for audit
  const lama = await bacaTetapan(db, params.organisasiId);
  const kunciDiubah = (Object.keys(baharu) as (keyof Tetapan)[]).filter(
    (k) => JSON.stringify(baharu[k]) !== JSON.stringify(lama[k]),
  );

  // If nothing changed, return early without audit
  if (kunciDiubah.length === 0) {
    return { ok: true, tetapan: baharu };
  }

  // 4. Upsert + audit in a single transaction
  await db.transaction(async (tx) => {
    await tx
      .insert(tetapan)
      .values({
        organisasi_id: params.organisasiId,
        data: baharu as unknown as Record<string, unknown>,
        dikemas_kini_pada: new Date(),
      })
      .onConflictDoUpdate({
        target: tetapan.organisasi_id,
        set: {
          data: baharu as unknown as Record<string, unknown>,
          dikemas_kini_pada: new Date(),
        },
      });

    await catatAudit(tx, {
      organisasiId: params.organisasiId,
      aktorId: params.aktorId,
      tindakan: "tetapan.simpan",
      sasaran: "tetapan",
      butiran: { kunciDiubah },
    });
  });

  return { ok: true, tetapan: baharu };
}
