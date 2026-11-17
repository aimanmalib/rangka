// apps/laman/src/app/[locale]/o/[slug]/layout.tsx
// Shared shell for every page under /[locale]/o/<slug>: session + membership guard,
// org theme colour, sticky top bar, navigation (bottom bar on phone, rail on desktop).

import { isLokaliti } from "@rangka/teras";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { navigasiUntuk } from "@/lib/konfigLaman";
import { muatKonteksOrg } from "@/lib/konteksOrg";
import GarisUkur from "../../GarisUkur";
import BarRangka from "./BarRangka";
import s from "./kerangka.module.css";
import NavRangka from "./NavRangka";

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
      <div className={s.kerangka}>
        <BarRangka
          namaOrg=""
          logo=""
          pengguna={{ nama: konteks.pengguna.name, emel: konteks.pengguna.email }}
          peranan={null}
        />
        <main className={s.halamanTolak}>
          <GarisUkur label={t("papan.garis")} />
          <div className={s.panelTolak} role="alert">
            <p className={s.panelTolakTeks}>{t("ralat.tiadaAkses")}</p>
            <Link href="/" className={s.pautan}>
              {t("tetapan.kembali")}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { pengguna, organisasi, peranan, tetapan } = konteks;
  const item = navigasiUntuk(peranan).map(({ kunci, laluan, ikon }) => ({ kunci, laluan, ikon }));

  // Warna organisasi menukar --papan untuk seluruh kerangka / org colour overrides --papan for the whole shell
  const gaya = { ["--papan" as string]: tetapan.warna } as CSSProperties;

  return (
    <div className={s.kerangka} style={gaya}>
      <BarRangka
        namaOrg={organisasi.nama}
        logo={tetapan.logo}
        pengguna={{ nama: pengguna.name, emel: pengguna.email }}
        peranan={peranan}
      />
      <div className={s.badan}>
        <NavRangka slug={slug} item={item} />
        <div className={s.kandungan}>{children}</div>
      </div>
    </div>
  );
}
