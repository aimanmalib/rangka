// apps/laman/src/app/[locale]/o/[slug]/layout.tsx
// Shared shell for every page under /[locale]/o/<slug>: session + membership guard,
// org theme colour, sticky top bar, navigation (bottom bar on phone, rail on desktop).
// The shell itself lives in packages/ui (@rangka/ui/kerangka); this file only feeds it.

import { isLokaliti } from "@rangka/teras";
import { GarisUkur, KerangkaAplikasi } from "@rangka/ui/kerangka";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import BarRangkaLaman from "@/kerangka/BarRangkaLaman";
import NavRangkaLaman from "@/kerangka/NavRangkaLaman";
import { navigasiUntuk } from "@/lib/konfigLaman";
import { muatKonteksOrg } from "@/lib/konteksOrg";
import s from "./tolak.module.css";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}

export default async function LayoutOrganisasi({ children, params }: Props) {
  const { locale, slug } = await params;

  if (!isLokaliti(locale)) notFound();
  setRequestLocale(locale);

  const konteks = await muatKonteksOrg(slug);

  // Layout tidak nampak sub-laluan; halaman dalam membuat semakan sendiri dengan laluan penuh.
  // A layout cannot see the sub-path; pages below run their own check with the full path.
  if (konteks.jenis === "belum-masuk") {
    redirect(`/${locale}/masuk?ke=${encodeURIComponent(`/${locale}/o/${slug}`)}`);
  }
  if (konteks.jenis === "tiada-org") notFound();

  if (konteks.jenis === "tiada-akses") {
    const t = await getTranslations({ locale });
    return (
      <KerangkaAplikasi
        bar={
          <BarRangkaLaman
            namaOrg=""
            logo=""
            pengguna={{ nama: konteks.pengguna.name, emel: konteks.pengguna.email }}
            peranan={null}
          />
        }
      >
        <main className={s.halaman}>
          <GarisUkur label={t("papan.garis")} />
          <div className={s.panel} role="alert">
            <p className={s.teks}>{t("ralat.tiadaAkses")}</p>
            <Link href="/" className={s.pautan}>
              {t("tetapan.kembali")}
            </Link>
          </div>
        </main>
      </KerangkaAplikasi>
    );
  }

  const { pengguna, organisasi, peranan, tetapan } = konteks;
  const item = navigasiUntuk(peranan).map(({ kunci, laluan, ikon }) => ({ kunci, laluan, ikon }));

  // Warna organisasi menukar --papan untuk seluruh kerangka / org colour overrides --papan for the whole shell
  return (
    <KerangkaAplikasi
      warna={tetapan.warna}
      bar={
        <BarRangkaLaman
          namaOrg={organisasi.nama}
          logo={tetapan.logo}
          pengguna={{ nama: pengguna.name, emel: pengguna.email }}
          peranan={peranan}
        />
      }
      nav={<NavRangkaLaman slug={slug} item={item} />}
    >
      {children}
    </KerangkaAplikasi>
  );
}
