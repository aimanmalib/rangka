"use server";

// Server action of the settings form (R3, R12). The session is read here: the organisation and the actor come from the
// server, never from the form body, and the clock is the server's. The role check, the form limits and the audit entry
// are in `simpanTetapanHadirDariBorang`. A busy database becomes a whole-form error; anything unexpected throws.

import { adalahRalatSibuk, slugSah } from "@rangka/teras";
import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { type HasilTetapanHadirBorang, simpanTetapanHadirDariBorang } from "@/servis/tetapanBorang";

const gagalUmum = (kunci: string): HasilTetapanHadirBorang => ({ ok: false, ralat: [{ medan: "umum", kunci }] });

export async function simpanTetapanTindakan(
  slug: string,
  locale: string,
  mentah: unknown,
): Promise<HasilTetapanHadirBorang> {
  if (typeof slug !== "string" || !slugSah(slug)) return gagalUmum("ralat.tiadaAkses");
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return gagalUmum("ralat.tiadaAkses");

  let hasil: HasilTetapanHadirBorang;
  try {
    hasil = await simpanTetapanHadirDariBorang(await dapatDb(), {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      mentah,
      had: {
        panjangLabelJenisMaks: tetapanBorang.panjangLabelJenisMaks,
        bilJenisMaks: tetapanBorang.bilJenisMaks,
      },
      sekarang: new Date(),
    });
  } catch (e) {
    if (adalahRalatSibuk(e)) return gagalUmum("ralat.hadir.sibuk");
    throw e;
  }

  if (hasil.ok && typeof locale === "string" && hasLocale(routing.locales, locale)) {
    const asas = `/${locale}/o/${slug}`;
    for (const laluan of [asas, `${asas}/tetapan`, `${asas}/sesi/baharu`]) revalidatePath(laluan);
  }
  return hasil;
}
