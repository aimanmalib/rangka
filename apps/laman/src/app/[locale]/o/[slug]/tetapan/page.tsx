// apps/laman/src/app/[locale]/o/[slug]/tetapan/page.tsx
// Admin settings page — server component.
// Handles auth guard, org lookup, role check; renders form + audit log.
// The page wrapper sets --papan CSS variable to the org's theme colour.

import { isLokaliti } from "@rangka/teras";
import { bacaTetapan, pengawalPeranan, senaraiAudit } from "@rangka/teras/pelayan";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type React from "react";
import { Link } from "@/i18n/navigation";
import { dapatDb, sesiSemasa } from "@/lib/pelayan";
import konfig from "../../../../../../konfig.json" with { type: "json" };
import BarRangka from "../BarRangka";
import BorangTetapan from "./BorangTetapan";
import SenaraiAudit from "./SenaraiAudit";
import styles from "./tetapan.module.css";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function TetapanLaman({ params }: Props) {
  const { locale, slug } = await params;

  if (!isLokaliti(locale)) notFound();
  setRequestLocale(locale);

  const pengguna = await sesiSemasa();

  // Not signed in → redirect to sign-in with return path
  if (pengguna === null) {
    const ke = encodeURIComponent(`/${locale}/o/${slug}/tetapan`);
    redirect(`/${locale}/masuk?ke=${ke}`);
  }

  const db = await dapatDb();

  const pengawal = await pengawalPeranan(db, {
    penggunaId: pengguna.id,
    slug,
    dibenarkan: ["pentadbir"],
  });

  // Organisation not found
  if (pengawal.jenis === "tiada-org") notFound();

  const t = await getTranslations({ locale, namespace: "tetapan" });
  const tGlobal = await getTranslations({ locale });

  // Insufficient role — render a calm refusal panel
  // (belum-masuk is already handled above; this only fires for tiada-akses)
  if (pengawal.jenis !== "ok") {
    const mesejKunci = pengawal.jenis === "tiada-akses" ? pengawal.kunci : "ralat.tiadaAkses";
    return (
      <>
        <BarRangka namaOrg="" logo="" />
        <main className={styles.halaman}>
          <svg className={styles.garisUkur} width="100%" height="12" aria-hidden="true" focusable="false">
            <line x1="0" y1="6" x2="100%" y2="6" />
            <line x1="0.5" y1="1" x2="0.5" y2="11" />
            <line x1="100%" y1="1" x2="100%" y2="11" transform="translate(-0.5 0)" />
          </svg>
          <span className={styles.garisanLabel}>rangka · tetapan</span>
          <div className={styles.panelTolak} role="alert">
            <p className={styles.panelTolakTeks}>{tGlobal(mesejKunci)}</p>
            <Link href={`/${locale}`} className={styles.pautan}>
              {t("kembali")}
            </Link>
          </div>
        </main>
      </>
    );
  }

  // Fetch settings + audit in parallel
  const [tetapan, auditBaris] = await Promise.all([
    bacaTetapan(db, pengawal.organisasi.id),
    senaraiAudit(db, pengawal.organisasi.id, konfig.audit.had),
  ]);

  // CSS variable cast — org colour themes the page via --papan override
  const pageStyle = {
    ["--papan" as string]: tetapan.warna,
  } as React.CSSProperties;

  return (
    <div style={pageStyle}>
      <BarRangka namaOrg={pengawal.organisasi.nama} logo={tetapan.logo} />
      <main className={styles.halaman}>
        <svg className={styles.garisUkur} width="100%" height="12" aria-hidden="true" focusable="false">
          <line x1="0" y1="6" x2="100%" y2="6" />
          <line x1="0.5" y1="1" x2="0.5" y2="11" />
          <line x1="100%" y1="1" x2="100%" y2="11" transform="translate(-0.5 0)" />
        </svg>
        <span className={styles.garisanLabel}>rangka · tetapan</span>

        <h1 className={styles.tajukOrg}>{pengawal.organisasi.nama}</h1>
        <p className={styles.subtajuk}>{t("tajuk")}</p>

        <div className={styles.kandungan}>
          <BorangTetapan
            slug={slug}
            locale={locale}
            tetapan={tetapan}
            senaraiZon={["UTC", ...Intl.supportedValuesOf("timeZone")]}
          />
          <SenaraiAudit baris={auditBaris} locale={locale} zonMasa={tetapan.zonMasa} />
        </div>
      </main>
    </div>
  );
}
