"use server";

// Server action of the "close sesi" control on the projector page (R2, R9). It reads the session itself: the
// organisation and the actor come from the server, never from the arguments (which only name the slug and the sesi).
// `tutupSesi` enforces the R10 rule (pentadbir any sesi, staf their own, pengguna none); a refusal returns `{ ok: false }`.
// A sesi that is already closed counts as done: the page then shows the closed state either way.

import { adalahRalatSibuk, slugSah } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { tutupSesi } from "@/servis/sesi";

export type HasilTutupPaparan = { ok: true } | { ok: false };

export async function tutupSesiTindakan(slug: string, locale: string, sesiId: string): Promise<HasilTutupPaparan> {
  if (typeof slug !== "string" || !slugSah(slug) || typeof sesiId !== "string" || sesiId === "") return { ok: false };
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return { ok: false };
  try {
    const hasil = await tutupSesi(await dapatDb(), {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      sesiId,
      sekarang: Date.now(),
    });
    if (!hasil.ok && hasil.ralat !== "ralat.hadir.sesiDitutup") return { ok: false };
  } catch (e) {
    if (e instanceof RalatAkses || adalahRalatSibuk(e)) return { ok: false };
    throw e;
  }
  if (typeof locale === "string" && hasLocale(routing.locales, locale)) revalidatePath(`/${locale}/o/${slug}`);
  return { ok: true };
}
