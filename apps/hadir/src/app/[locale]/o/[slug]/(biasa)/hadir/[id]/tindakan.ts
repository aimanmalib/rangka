"use server";

// Server action of the check-in form (R7, R8, R14). The organisation, the person and the clock come from the server;
// the arguments name only the slug, the page language and the sesi id, plus the typed kod. The kod is never put in a
// URL: the form posts it here. The answer is a small state (see `jawabDaftar`) that never holds the kod.

import type { KeadaanDaftar } from "@/domain/borangKod";
import { jawabDaftar } from "@/lib/jawabDaftar";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";

export async function daftarTindakan(
  slug: string,
  locale: string,
  sesiId: string,
  kod: string,
): Promise<KeadaanDaftar> {
  return jawabDaftar({ muatKonteks: muatKonteksOrg, dapatDb, sekarang: Date.now }, slug, locale, sesiId, kod);
}
