// One guard for every page under /[locale]/o/<slug>: session and membership, org theme colour, top bar.
// A non-member sees a refusal panel with no organisation data. Pages below also check the context
// themselves before reading anything, because a layout and its page can render at the same time.

import { GarisUkur, KerangkaAplikasi } from "@rangka/ui/kerangka";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import BarRangkaTempah from "@/kerangka/BarRangkaTempah";
import { keputusanLayout } from "@/lib/keputusanLayout";
import { muatKonteksOrg } from "@/lib/pelayan";
import a from "../../aplikasi.module.css";
import s from "./tolak.module.css";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}

export default async function LayoutOrganisasi({ children, params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const konteks = await muatKonteksOrg(slug);
  const keputusan = keputusanLayout(konteks, locale, slug);

  if (keputusan.tindakan === "alih") redirect(keputusan.ke);
  if (keputusan.tindakan === "tiada") notFound();

  if (konteks.jenis === "tiada-akses") {
    const t = await getTranslations();
    return (
      <KerangkaAplikasi
        bar={
          <BarRangkaTempah
            namaOrg={t("aplikasi.nama")}
            pengguna={{ nama: konteks.pengguna.name, emel: konteks.pengguna.email }}
          />
        }
      >
        <main className={a.lajur}>
          <GarisUkur label={t("tempah.akses.garis")} />
          <h1 id="tajuk-akses" className={a.tajuk}>
            {t("tempah.akses.tajuk")}
          </h1>
          <div className={s.panel} role="alert" aria-labelledby="tajuk-akses">
            <p className={s.teks}>{t("tempah.akses.teks")}</p>
            <Link href="/" className={s.pautan}>
              {t("tempah.akses.pulang")}
            </Link>
          </div>
        </main>
      </KerangkaAplikasi>
    );
  }

  if (konteks.jenis !== "ok") notFound(); // unreachable: keputusanLayout covers every other case

  const { pengguna, organisasi, peranan, tetapan } = konteks;
  return (
    <KerangkaAplikasi
      warna={tetapan.warna}
      bar={
        <BarRangkaTempah
          namaOrg={organisasi.nama}
          logo={tetapan.logo}
          pengguna={{ nama: pengguna.name, emel: pengguna.email }}
          peranan={peranan}
        />
      }
    >
      {children}
    </KerangkaAplikasi>
  );
}
