"use server";

// Server actions of the settings screen (R12): save the booking rules, save a sumber (create or change), and
// deactivate or reactivate a sumber. Each reads the session itself; the browser sends only the form body. Role, user and
// organisation come from `muatKonteksOrg`, and the service checks the role again (R10).

import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { slugSah } from "@/domain/keputusan";
import { routing } from "@/i18n/routing";
import { tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import {
  type HasilSumberBorang,
  type HasilTetapanBorang,
  type HasilTogolBorang,
  simpanSumberDariBorang,
  simpanTetapanDariBorang,
  togolSumberDariBorang,
} from "@/servis/tetapanBorang";

type Gagal = { ok: false; ralat: { medan: string; kunci: string }[] };

const tiadaAkses: Gagal = { ok: false, ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }] };

/** The signed-in member of the organisation, or `null`. Nothing about the user comes from the browser. */
async function aktor(slug: string) {
  if (!slugSah(slug)) return null;
  const konteks = await muatKonteksOrg(slug);
  return konteks.jenis === "ok" ? { organisasiId: konteks.organisasi.id, aktorId: konteks.pengguna.id } : null;
}

/** What a change of settings or sumber touches: the settings page, the day grid, "my tempahan" and approvals. */
function segarkan(slug: string, locale: string): void {
  if (typeof locale !== "string" || !hasLocale(routing.locales, locale)) return;
  const asas = `/${locale}/o/${slug}`;
  for (const laluan of [asas, `${asas}/tetapan`, `${asas}/saya`, `${asas}/kelulusan`]) revalidatePath(laluan);
}

export async function simpanTetapanTindakan(
  slug: string,
  locale: string,
  mentah: unknown,
): Promise<HasilTetapanBorang> {
  const a = await aktor(slug);
  if (a === null) return tiadaAkses;
  const hasil = await simpanTetapanDariBorang(await dapatDb(), {
    ...a,
    mentah,
    had: {
      panjangLabelJenisMaks: tetapanBorang.panjangLabelJenisMaks,
      bilJenisMaks: tetapanBorang.bilJenisMaks,
    },
    sekarang: new Date(),
  });
  if (hasil.ok) segarkan(slug, locale);
  return hasil;
}

export async function simpanSumberTindakan(slug: string, locale: string, mentah: unknown): Promise<HasilSumberBorang> {
  const a = await aktor(slug);
  if (a === null) return tiadaAkses;
  const hasil = await simpanSumberDariBorang(await dapatDb(), { ...a, mentah, sekarang: new Date() });
  if (hasil.ok) segarkan(slug, locale);
  return hasil;
}

export async function togolSumberTindakan(slug: string, locale: string, mentah: unknown): Promise<HasilTogolBorang> {
  const a = await aktor(slug);
  if (a === null) return tiadaAkses;
  const hasil = await togolSumberDariBorang(await dapatDb(), { ...a, mentah, sekarang: new Date() });
  if (hasil.ok) segarkan(slug, locale);
  return hasil;
}
