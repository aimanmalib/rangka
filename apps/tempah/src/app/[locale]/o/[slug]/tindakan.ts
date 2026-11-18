"use server";

// Server action of the day grid: book the selected range. Reads the session itself; the browser sends only the
// request body (sumber, date, slot minutes, title). Role, user and organisation come from `muatKonteksOrg`.

import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { slugSah } from "@/domain/keputusan";
import { routing } from "@/i18n/routing";
import { tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { type HasilTempah, tempahDariBorang } from "@/servis/tempahanBorang";

export async function tempahTindakan(slug: string, locale: string, mentah: unknown): Promise<HasilTempah> {
  if (typeof slug !== "string" || !slugSah(slug)) return { ok: false, ralat: "ralat.tiadaAkses" };

  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return { ok: false, ralat: "ralat.tiadaAkses" };

  const db = await dapatDb();
  const hasil = await tempahDariBorang(db, {
    organisasiId: konteks.organisasi.id,
    aktorId: konteks.pengguna.id,
    mentah,
    panjangTajukMaks: tetapanBorang.panjangTajukMaks,
    zon: konteks.tetapan.zonMasa,
    sekarang: new Date(),
  });

  // A new booking, or a clash: either way the grid data changed, so the page renders again with fresh cells.
  const berubah = hasil.ok || hasil.ralat === "ralat.tempah.bertindih";
  if (berubah && typeof locale === "string" && hasLocale(routing.locales, locale)) {
    // "layout": a new waiting booking changes the approvals badge, which the layout reads.
    revalidatePath(`/${locale}/o/${slug}`, "layout");
  }
  return hasil;
}
