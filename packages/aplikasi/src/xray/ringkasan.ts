// ringkasan.ts: nombor jalur ringkasan sesuatu aplikasi, daripada peratus.json sahaja. Tulen.
// Summary-strip numbers of an app, from peratus.json only. Pure.

import type { Peratus } from "./jenis";

export type AngkaRingkasan = {
  /** Peratus kod yang dimuat skrin aplikasi yang datang daripada rangka. / Percent of loaded code from the skeleton. */
  peratusRangka: number;
  /** Selebihnya: kod khusus aplikasi. / The rest: app-specific code. */
  peratusAplikasi: number;
  /** Jumlah baris kod yang dimuat (rangka + aplikasi). / Total loaded lines. */
  baris: number;
};

export function angkaRingkasan(data: Peratus, aplikasi: string): AngkaRingkasan | null {
  const a = data[aplikasi];
  if (a === undefined) return null;
  return {
    peratusRangka: a.peratusRangka,
    peratusAplikasi: 100 - a.peratusRangka,
    baris: a.rangka.baris + a.aplikasi.baris,
  };
}
