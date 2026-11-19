// Code service (R6): the ONE place a `kod_tetingkap` row is created.
// Concurrent readers of a new window get the same kod through three layers: (1) `bacaKod`, a plain SELECT with no write
// lock, answers every hit; (2) a miss runs `pastikanKod` inside a write transaction, which reads again before it draws;
// (3) the insert is `ON CONFLICT (sesi_id, tetingkap) DO NOTHING` followed by a re-select, so a writer that skipped
// layer 2 still returns the stored row, never its own draw. The kod is never logged, audited or put in an error.

import { randomInt } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { kodTetingkap } from "../db/skema";
import { type Acak, janaKod, kodJiran } from "../domain/kod";
import { mulaTetingkap } from "../domain/tetingkap";
import type { DbTulis, RekodSesi } from "./sesiTutup";

/** What a read needs: `Db` and a drizzle transaction both fit. */
export type DbBaca = Pick<DbTulis, "select">;

/** The fields of the sesi that identify its codes. */
export type SesiKod = Pick<RekodSesi, "id" | "organisasi_id">;

/** The fields `pastikanKod` needs: the sesi's own snapshot (never the current settings) and its stored status. */
export type SesiCipta = SesiKod & Pick<RekodSesi, "status" | "mula" | "saat_putaran" | "panjang_kod">;

/** The default source: `node:crypto` `randomInt(0, maks)`. Safe while `maks ≤ 2^48`, which the config load checks. */
export const acakSelamat: Acak = (maks) => randomInt(0, maks);

/** Layer 1: the stored kod of window `n`, or `null` when it was not created yet. Plain SELECT: no write, no draw. */
export async function bacaKod(db: DbBaca, sesi: SesiKod, n: number): Promise<string | null> {
  const [baris] = await db
    .select({ kod: kodTetingkap.kod })
    .from(kodTetingkap)
    .where(
      and(
        eq(kodTetingkap.sesi_id, sesi.id),
        eq(kodTetingkap.organisasi_id, sesi.organisasi_id),
        eq(kodTetingkap.tetingkap, n),
      ),
    )
    .limit(1);
  return baris?.kod ?? null;
}

/**
 * The kod of window `n`, created when it does not exist. Call it on a write transaction (`db.transaction`), after
 * `bacaKod` missed. Only the current window is ever created: a past window stays absent, so "no row" for `n − 1` means
 * "no valid grace code".
 *
 * Guards (a caller bug, so it throws instead of returning a value): `n` must be a non-negative integer, and the sesi
 * must be stored `dibuka`. The caller re-reads the sesi in the same transaction and decides the effective state
 * (length, not started) before calling; this function only sees the stored status.
 *
 * The draw excludes the stored kod of windows `n − 1` and `n + 1` when they exist, so adjacent windows never share a kod.
 * `sekarang` is only the `dicipta_pada` stamp; it defaults to the window start so no clock is read here.
 * Returns the STORED kod: if the insert lost to another writer, that writer's kod, not the local draw.
 */
export async function pastikanKod(
  tx: DbTulis,
  sesi: SesiCipta,
  n: number,
  acak: Acak = acakSelamat,
  sekarang?: number,
): Promise<string> {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("pastikanKod: window must be a non-negative integer");
  if (sesi.status !== "dibuka") throw new Error("pastikanKod: no code is created for a sesi that is not open");

  const ada = await bacaKod(tx, sesi, n);
  if (ada !== null) return ada;

  const jiran = await tx
    .select({ tetingkap: kodTetingkap.tetingkap, kod: kodTetingkap.kod })
    .from(kodTetingkap)
    .where(
      and(
        eq(kodTetingkap.sesi_id, sesi.id),
        eq(kodTetingkap.organisasi_id, sesi.organisasi_id),
        inArray(kodTetingkap.tetingkap, [n - 1, n + 1]),
      ),
    );
  const kod = janaKod(sesi.panjang_kod, acak, kodJiran(new Map(jiran.map((j) => [j.tetingkap, j.kod])), n));

  const bermula = mulaTetingkap(sesi.mula, sesi.saat_putaran, n);
  await tx
    .insert(kodTetingkap)
    .values({
      sesi_id: sesi.id,
      tetingkap: n,
      organisasi_id: sesi.organisasi_id,
      bermula_pada: bermula,
      kod,
      dicipta_pada: sekarang ?? bermula,
    })
    .onConflictDoNothing({ target: [kodTetingkap.sesi_id, kodTetingkap.tetingkap] });

  const disimpan = await bacaKod(tx, sesi, n);
  if (disimpan === null) throw new Error("pastikanKod: the row is missing after the insert");
  return disimpan;
}
