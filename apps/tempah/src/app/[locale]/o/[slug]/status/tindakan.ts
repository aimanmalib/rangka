"use server";

// Server action of the approval and "my tempahan" screens: approve, reject (with an optional reason) or cancel.
// Reads the session itself; the browser sends only `{ id, ke, sebab }`. Role, user and organisation come from
// `muatKonteksOrg`, and `ubahStatus` checks the role again (R10).

import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { slugSah } from "@/domain/keputusan";
import { routing } from "@/i18n/routing";
import { tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { type HasilUbahBorang, ubahStatusDariBorang } from "@/servis/statusBorang";

export async function ubahStatusTindakan(slug: string, locale: string, mentah: unknown): Promise<HasilUbahBorang> {
  if (!slugSah(slug)) return { ok: false, ralat: "ralat.tiadaAkses" };

  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return { ok: false, ralat: "ralat.tiadaAkses" };

  const db = await dapatDb();
  const hasil = await ubahStatusDariBorang(db, {
    organisasiId: konteks.organisasi.id,
    aktorId: konteks.pengguna.id,
    mentah,
    panjangSebabMaks: tetapanBorang.panjangSebabMaks,
    sekarang: new Date(),
  });

  // The lists change on success, and a lost race (`sudahBerubah`, a clash) means the page showed old data: refresh both.
  const berubah = hasil.ok || hasil.ralat.startsWith("ralat.tempah.");
  if (berubah && typeof locale === "string" && hasLocale(routing.locales, locale)) {
    const asas = `/${locale}/o/${slug}`;
    // "layout": the approvals badge in the navigation is read by the layout, so it must render again too.
    revalidatePath(asas, "layout");
    revalidatePath(`${asas}/saya`);
    revalidatePath(`${asas}/kelulusan`);
  }
  return hasil;
}
