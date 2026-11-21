// LayoutLokaliti.tsx: layout akar setiap aplikasi di bawah [locale]. Fon dimuat di sini kerana next/font
// mesti dipanggil pada aras modul dengan pilihan literal; pakej ini ditranspil oleh Next (transpilePackages).
// Root layout of every app under [locale]. Fonts load here because next/font must be called at module
// scope with literal options; this package is compiled by Next (transpilePackages).

import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import type { NamaAplikasiXRay } from "../xray/jenis";
import XRay from "../xray/XRay";
import s from "./kulit.module.css";

const fonTajuk = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--fon-tajuk-muat",
});
const fonBadan = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--fon-badan-muat",
});

/** Props yang Next beri kepada layout dan generateMetadata. / Props Next gives to the layout and generateMetadata. */
export type PropsLayout = { children: ReactNode; params: Promise<{ locale: string }> };

/** Tajuk dan penerangan tab daripada `aplikasi.nama` dan `aplikasi.keterangan` dalam lokaliti permintaan. / Tab title and meta description from `aplikasi.nama` and `aplikasi.keterangan` in the request locale. */
export async function metadataAplikasi(params: PropsLayout["params"], ikon: string): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "aplikasi" });
  return { title: t("nama"), description: t("keterangan"), icons: { icon: ikon } };
}

export async function LayoutLokaliti({
  children,
  params,
  locales,
  aplikasi,
}: PropsLayout & {
  locales: readonly string[];
  /** Nama aplikasi untuk jalur ringkasan X-ray. Tanpa ini tiada ringkasan; label X-ray tetap berfungsi. / App name for the X-ray summary. */
  aplikasi?: NamaAplikasiXRay;
}) {
  const { locale } = await params;
  if (!hasLocale(locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} className={`${fonTajuk.variable} ${fonBadan.variable}`}>
      <body className={s.korpus}>
        <NextIntlClientProvider>
          {children}
          <XRay aplikasi={aplikasi} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
