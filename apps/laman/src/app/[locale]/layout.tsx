import { metadataKongsi, muatMeta } from "@rangka/aplikasi/meta";
import { isLokaliti, lokaliti } from "@rangka/teras";
import "@rangka/ui/tokens.css";
import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { konfigLaman } from "@/lib/konfigLaman";
import konfigMentah from "../../../konfig.json" with { type: "json" };
import "./global.css";

const meta = muatMeta(konfigMentah.meta);

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--fon-tajuk-muat",
  display: "swap",
});

const atkinsonHyperlegible = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--fon-badan-muat",
  display: "swap",
});

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return lokaliti.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return {
    title: t("laman.tajukMeta"),
    description: t("laman.keteranganMeta"),
    manifest: "/manifest.webmanifest",
    icons: { icon: "/ikon/rangka.svg", apple: "/ikon/apple-touch-icon.png" },
    appleWebApp: { capable: true, title: konfigLaman.pwa.namaPendek, statusBarStyle: "default" },
    ...(isLokaliti(locale)
      ? metadataKongsi({
          meta,
          lokaliti: locale,
          tajuk: t("laman.tajukMeta"),
          keterangan: t("laman.keteranganMeta"),
          namaLaman: konfigLaman.pwa.nama,
          altKad: t("laman.kadOgAlt"),
        })
      : {}),
  };
}

export const viewport: Viewport = {
  themeColor: konfigLaman.pwa.warnaTema,
};

export default async function LokalLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!isLokaliti(locale)) {
    notFound();
  }

  // Dayakan penjanaan statik per-laluan
  setRequestLocale(locale);

  return (
    <html lang={locale} className={`${bricolageGrotesque.variable} ${atkinsonHyperlegible.variable}`}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
