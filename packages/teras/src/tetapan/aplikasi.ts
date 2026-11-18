// Generic parts of an app's own settings service (Tempah, Hadir): read with fallback, issue to field error, changed-keys diff.
// Pure and browser-safe. The table and the permission check stay in the app, because they differ per app.

import type { ParamRalat } from "../hasil";

/** A field error for a form: `medan` is a path such as `panjangKod`, `kunci` a `ralat.*` message key. */
export interface RalatTetapan {
  medan: string;
  kunci: string;
  nilai?: ParamRalat;
}

/** The part of a zod schema these helpers use, so teras does not depend on one zod type. */
export interface SkemaSemak<T> {
  safeParse(
    nilai: unknown,
  ):
    | { success: true; data: T }
    | { success: false; error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] } };
}

/**
 * Stored settings over the defaults. The rules may be cross-field, so there is no per-key merge: when the merged object
 * is invalid, or nothing usable is stored, the result is a clone of the defaults. Never throws.
 */
export function gabungDenganLalai<T extends object>(skema: SkemaSemak<T>, lalai: T, simpanan: unknown): T {
  if (simpanan === undefined || simpanan === null || typeof simpanan !== "object" || Array.isArray(simpanan)) {
    return structuredClone(lalai);
  }
  const hasil = skema.safeParse({ ...lalai, ...(simpanan as object) });
  return hasil.success ? hasil.data : structuredClone(lalai);
}

/** Schema issues as field errors. The issue message is the `ralat.*` key. */
export function ralatDariIsu(isu: readonly { path: readonly PropertyKey[]; message: string }[]): RalatTetapan[] {
  return isu.map((i) => ({ medan: i.path.map(String).join(".") || "umum", kunci: i.message }));
}

export interface BezaTetapan {
  kunciDiubah: string[];
  /** The `butiran` of the audit entry: changed keys with their old and new value. */
  butiran: { kunciDiubah: string[]; daripada: Record<string, unknown>; kepada: Record<string, unknown> };
}

/** Top-level keys of `baharu` whose value differs from `lama` (compared as JSON), with the audit details. */
export function bezaTetapan<T extends object>(lama: T, baharu: T): BezaTetapan {
  const a = lama as Record<string, unknown>;
  const b = baharu as Record<string, unknown>;
  const kunciDiubah = Object.keys(b).filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]));
  return {
    kunciDiubah,
    butiran: {
      kunciDiubah,
      daripada: Object.fromEntries(kunciDiubah.map((k) => [k, a[k]])),
      kepada: Object.fromEntries(kunciDiubah.map((k) => [k, b[k]])),
    },
  };
}
