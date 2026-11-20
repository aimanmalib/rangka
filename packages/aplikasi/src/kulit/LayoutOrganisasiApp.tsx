// One guard for every page under /[locale]/o/<slug>: session and membership, org theme colour, top bar.
// A non-member sees a refusal panel with no organisation data. Pages below also check the context
// themselves before reading anything, because a layout and its page can render at the same time.
// Server code. Everything app-specific (context loader, texts, Link, toggle, nav) comes in as props.

import { KerangkaAplikasi, type KomponenPautan, PanelTiadaAkses } from "@rangka/ui/kerangka";
import p from "@rangka/ui/kerangka/panel.module.css";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { kepalaLaluan, keputusanLayout } from "../keputusanLayout";
import type { KonteksOrg } from "../pelayan";
import { BarRangkaApp } from "./BarRangkaApp";

export type KonteksOrgOk = Extract<KonteksOrg, { jenis: "ok" }>;

export interface PropsLayoutOrganisasiApp {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
  /** The app's `routing.locales`. */
  locales: readonly string[];
  muatKonteksOrg: (slug: string) => Promise<KonteksOrg>;
  /** Namespace of the refusal texts, e.g. "tempah.akses" (keys `garis`, `tajuk`, `teks`, `pulang`). */
  ruangAkses: string;
  /** The app's own Link (home link of the refusal panel). */
  Pautan: KomponenPautan;
  /** The app's language toggle element. */
  togol: ReactNode;
  /** Builds the app's navigation for a member. May read the DB (e.g. a count badge). */
  nav: (konteks: KonteksOrgOk, slug: string) => ReactNode | Promise<ReactNode>;
  /** Member shell only: the content column has no 960 px cap (a projector page). The refusal shell is unchanged. */
  lebarPenuh?: boolean;
}

export async function LayoutOrganisasiApp({
  children,
  params,
  locales,
  muatKonteksOrg,
  ruangAkses,
  Pautan,
  togol,
  nav,
  lebarPenuh,
}: PropsLayoutOrganisasiApp) {
  const { locale, slug } = await params;
  if (!hasLocale(locales, locale)) notFound();
  setRequestLocale(locale);

  const konteks = await muatKonteksOrg(slug);
  const laluan = (await headers()).get(kepalaLaluan);
  const keputusan = keputusanLayout(konteks, locale, slug, laluan);

  if (keputusan.tindakan === "alih") redirect(keputusan.ke);
  if (keputusan.tindakan === "tiada") notFound();

  if (konteks.jenis === "tiada-akses") {
    const t = await getTranslations();
    const ta = await getTranslations(ruangAkses);
    return (
      <KerangkaAplikasi
        bar={
          <BarRangkaApp
            namaOrg={t("aplikasi.nama")}
            pengguna={{ nama: konteks.pengguna.name, emel: konteks.pengguna.email }}
            togol={togol}
          />
        }
      >
        <PanelTiadaAkses
          garis={ta("garis")}
          tajuk={ta("tajuk")}
          teks={ta("teks")}
          pautan={
            <Pautan href="/" className={p.pautan}>
              {ta("pulang")}
            </Pautan>
          }
        />
      </KerangkaAplikasi>
    );
  }

  if (konteks.jenis !== "ok") notFound(); // unreachable: keputusanLayout covers every other case

  const { pengguna, organisasi, peranan, tetapan } = konteks;

  return (
    <KerangkaAplikasi
      warna={tetapan.warna}
      bar={
        <BarRangkaApp
          namaOrg={organisasi.nama}
          logo={tetapan.logo}
          pengguna={{ nama: pengguna.name, emel: pengguna.email }}
          peranan={peranan}
          togol={togol}
        />
      }
      nav={await nav(konteks, slug)}
      lebarPenuh={lebarPenuh}
    >
      {children}
    </KerangkaAplikasi>
  );
}
