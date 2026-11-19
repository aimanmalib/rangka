"use server";

// Server action of the open-a-sesi form (R2, R5). It reads the session itself: the organisation, the actor and the clock
// come from the server, never from the form body. Expected failures come back as field errors (message keys and ICU
// params, translated by the form); `RalatAkses` and a busy database become form-level keys. Anything else is a bug and throws.
// On success it returns the new sesi's id, and the form goes to that sesi's projector page.

import { adalahRalatSibuk, type Peranan, slugSah } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { bacaBorangSesi, petakanRalatBuka, type RalatBuka, semakBorangSesi } from "@/domain/borangSesi";
import { routing } from "@/i18n/routing";
import { hadTetapanHadir, tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { bukaSesi } from "@/servis/sesi";

export type HasilBukaBorang = { ok: true; sesiId: string } | { ok: false; ralat: RalatBuka[] };

const gagalUmum = (kunci: string): HasilBukaBorang => ({ ok: false, ralat: [{ medan: "umum", kunci }] });

export async function bukaSesiTindakan(slug: string, locale: string, mentah: unknown): Promise<HasilBukaBorang> {
  if (typeof slug !== "string" || !slugSah(slug)) return gagalUmum("ralat.tiadaAkses");
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return gagalUmum("ralat.tiadaAkses");

  const borang = bacaBorangSesi(mentah);
  const ralatBorang = semakBorangSesi(borang, {
    panjangTajukMaks: tetapanBorang.panjangTajukMaks,
    panjangSesi: hadTetapanHadir.panjangSesiMinit,
  });
  if (ralatBorang.length > 0) return { ok: false, ralat: ralatBorang };
  let sesiId: string;
  try {
    const hasil = await bukaSesi(await dapatDb(), {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      tajuk: borang.tajuk,
      jenis: borang.jenis,
      panjangMinit: borang.panjangMinit,
      jangkaan:
        borang.jangkaan.mod === "pilihan"
          ? { pengguna: borang.jangkaan.pengguna }
          : borang.jangkaan.peranan === undefined
            ? {}
            : { peranan: borang.jangkaan.peranan as Peranan[] }, // untrusted strings: bukaSesi checks each one
      sekarang: Date.now(),
      panjangTajukMaks: tetapanBorang.panjangTajukMaks,
    });
    if (!hasil.ok) return { ok: false, ralat: [petakanRalatBuka(hasil)] };
    sesiId = hasil.sesi.id;
  } catch (e) {
    if (e instanceof RalatAkses) return gagalUmum("ralat.tiadaAkses");
    if (adalahRalatSibuk(e)) return gagalUmum("ralat.hadir.sibuk");
    throw e;
  }

  if (typeof locale === "string" && hasLocale(routing.locales, locale)) revalidatePath(`/${locale}/o/${slug}`);
  return { ok: true, sesiId };
}
