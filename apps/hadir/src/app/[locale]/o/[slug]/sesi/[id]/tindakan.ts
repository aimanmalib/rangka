"use server";

// Server actions of the attendance page (R7, R10): mark a person present by hand, and undo a manual mark. The organisation
// and the actor come from the server session (see `jawabManual`); the arguments name the slug, the page language, the
// sesi and the person. The services enforce who may do it; a refusal comes back as a message key.

import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { type HasilManual, jawabManual } from "@/lib/jawabManual";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { batalManual, tandaManual } from "@/servis/kehadiran";

export type { HasilManual };

const bahan = { muatKonteks: muatKonteksOrg, dapatDb, sekarang: Date.now, tanda: tandaManual, batal: batalManual };

function segarkan(slug: unknown, locale: unknown, sesiId: unknown): void {
  if (typeof slug !== "string" || typeof locale !== "string" || !hasLocale(routing.locales, locale)) return;
  revalidatePath(`/${locale}/o/${slug}`);
  if (typeof sesiId === "string" && sesiId !== "") revalidatePath(`/${locale}/o/${slug}/sesi/${sesiId}`);
}

export async function tandaManualTindakan(
  slug: string,
  locale: string,
  sesiId: string,
  penggunaId: string,
): Promise<HasilManual> {
  const hasil = await jawabManual(bahan, "tanda", slug, sesiId, penggunaId);
  if (hasil.ok) segarkan(slug, locale, sesiId);
  return hasil;
}

export async function batalManualTindakan(
  slug: string,
  locale: string,
  sesiId: string,
  penggunaId: string,
): Promise<HasilManual> {
  const hasil = await jawabManual(bahan, "batal", slug, sesiId, penggunaId);
  if (hasil.ok) segarkan(slug, locale, sesiId);
  return hasil;
}
