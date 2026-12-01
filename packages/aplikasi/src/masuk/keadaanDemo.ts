// packages/aplikasi/src/masuk/keadaanDemo.ts
// What the sign-in URL says about the demo block: `?demo=1` (came from a demo card) or `?demo=<kod>[&minit=<n>]`
// (the start route sent the visitor back). Pure; takes anything with a URLSearchParams-like `get`.

import type { KodRalatDemo } from "../demo/mulaHttp";

/** The one public entry URL of an app's sign-in page (demo block on top), relative to the locale. */
export const laluanMasukDemo = "/masuk?demo=1";

export interface KeadaanDemo {
  /** True when the block sits above the password form. The block is now always above whenever it exists. */
  diAtas: boolean;
  ralat: KodRalatDemo | null;
  /** Wait in minutes, only for `had`. */
  minit: number | null;
}

const kodRalat: readonly KodRalatDemo[] = ["mati", "had", "penuh", "gagal", "sertaiTiada"];

/** Upper bound of the wait shown: one day. A display bound for an untrusted URL value, not a business limit. */
const minitMaks = 1440;

function bacaMinit(mentah: string | null): number | null {
  if (mentah === null || !/^[0-9]{1,4}$/.test(mentah)) return null;
  const n = Number(mentah);
  return n >= 1 && n <= minitMaks ? n : null;
}

export function keadaanDemo(parameter: { get(nama: string): string | null }): KeadaanDemo {
  const demo = parameter.get("demo");
  if (demo === "1") return { diAtas: true, ralat: null, minit: null };
  const ralat = kodRalat.find((k) => k === demo) ?? null;
  if (ralat === null) return { diAtas: true, ralat: null, minit: null };
  return { diAtas: true, ralat, minit: ralat === "had" ? bacaMinit(parameter.get("minit")) : null };
}
