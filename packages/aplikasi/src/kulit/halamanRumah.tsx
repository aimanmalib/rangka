// Server part of the app home page: locale check, translations, demo settings per request, then <RumahAplikasi>.
// Bahagian pelayan halaman utama aplikasi. Dipakai oleh page.tsx setiap aplikasi.

import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { type HasilTetapanDemo, propsDemo } from "../demo";
import RumahAplikasi from "./RumahAplikasi";

export interface KunciRumah {
  nama: string;
  garis: string;
  tajuk: string;
  pengenalan: string;
  masuk: string;
}

export interface PilihanHalamanRumah {
  lokaliti: readonly string[];
  tetapanDemo: () => HasilTetapanDemo;
  kunci: KunciRumah;
  togolBahasa: ReactNode;
  pautanMasuk: (teks: string) => ReactNode;
}

export async function halamanRumah(params: Promise<{ locale: string }>, p: PilihanHalamanRumah) {
  const { locale } = await params;
  if (!hasLocale(p.lokaliti, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  await connection(); // read the demo settings per request, never frozen at build time
  const demo = propsDemo(p.tetapanDemo());
  return (
    <RumahAplikasi
      nama={t(p.kunci.nama)}
      garis={t(p.kunci.garis)}
      tajuk={t(p.kunci.tajuk)}
      pengenalan={t(p.kunci.pengenalan)}
      lokal={locale}
      demo={demo}
      togolBahasa={p.togolBahasa}
      pautanMasuk={p.pautanMasuk(t(p.kunci.masuk))}
    />
  );
}
