// One guard for every page under /[locale]/o/<slug>: session and membership, org theme colour, top bar.
// A non-member sees a refusal panel with no organisation data. Pages below also check the context
// themselves before reading anything, because a layout and its page can render at the same time.

import { kepalaLaluan, keputusanLayout } from "@rangka/aplikasi";
import { BarRangkaApp } from "@rangka/aplikasi/kulit";
import a from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur, KerangkaAplikasi, type LencanaNav } from "@rangka/ui/kerangka";
import p from "@rangka/ui/kerangka/panel.module.css";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { kebenaran } from "@/domain/izin";
import { navigasiUntuk } from "@/domain/navigasi";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import NavRangkaTempah from "@/kerangka/NavRangkaTempah";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import { tetapanNavigasi } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { bilMenunggu } from "@/servis/tempahanKelulusan";

/** The navigation item that carries the waiting count. Its permission comes from konfig.json (`perlu`). */
const kunciKelulusan = "kelulusan";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}

export default async function LayoutOrganisasi({ children, params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const konteks = await muatKonteksOrg(slug);
  const laluan = (await headers()).get(kepalaLaluan);
  const keputusan = keputusanLayout(konteks, locale, slug, laluan);

  if (keputusan.tindakan === "alih") redirect(keputusan.ke);
  if (keputusan.tindakan === "tiada") notFound();

  if (konteks.jenis === "tiada-akses") {
    const t = await getTranslations();
    return (
      <KerangkaAplikasi
        bar={
          <BarRangkaApp
            namaOrg={t("aplikasi.nama")}
            pengguna={{ nama: konteks.pengguna.name, emel: konteks.pengguna.email }}
            togol={<TogolBahasaApp />}
          />
        }
      >
        <main className={a.lajur}>
          <GarisUkur label={t("tempah.akses.garis")} />
          <h1 id="tajuk-akses" className={a.tajuk}>
            {t("tempah.akses.tajuk")}
          </h1>
          <div className={p.panel} role="alert" aria-labelledby="tajuk-akses">
            <p className={p.teks}>{t("tempah.akses.teks")}</p>
            <Link href="/" className={p.pautan}>
              {t("tempah.akses.pulang")}
            </Link>
          </div>
        </main>
      </KerangkaAplikasi>
    );
  }

  if (konteks.jenis !== "ok") notFound(); // unreachable: keputusanLayout covers every other case

  const { pengguna, organisasi, peranan, tetapan } = konteks;
  const izin = kebenaran(peranan);
  const item = navigasiUntuk(tetapanNavigasi, izin);

  // Waiting count for the approvals badge, only for a role that may decide (the service refuses anyone else).
  const lencana: Record<string, LencanaNav> = {};
  if (izin.urusSemua && item.some((i) => i.kunci === kunciKelulusan)) {
    const bil = await bilMenunggu(await dapatDb(), {
      organisasiId: organisasi.id,
      aktorId: pengguna.id,
      sekarang: new Date(),
    });
    if (bil > 0) {
      const t = await getTranslations("tempah.tab");
      lencana[kunciKelulusan] = { teks: String(bil), label: t("menungguBil", { bil }) };
    }
  }

  return (
    <KerangkaAplikasi
      warna={tetapan.warna}
      bar={
        <BarRangkaApp
          namaOrg={organisasi.nama}
          logo={tetapan.logo}
          pengguna={{ nama: pengguna.name, emel: pengguna.email }}
          peranan={peranan}
          togol={<TogolBahasaApp />}
        />
      }
      nav={
        <NavRangkaTempah
          slug={slug}
          item={item.map(({ kunci, laluan, ikon }) => ({ kunci, laluan, ikon }))}
          lencana={lencana}
        />
      }
    >
      {children}
    </KerangkaAplikasi>
  );
}
