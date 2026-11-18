import { svgQr } from "@rangka/teras";
import { kelasPautan, PanelTiadaAkses, PanelTidakTersedia } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { urlQrSumber } from "@/domain/qr";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import ButangCetak from "@/komponen/ButangCetak";
import { tetapanQr } from "@/konfig";
import { dapatDb, muatKonteksOrg, urlAsasAplikasi } from "@/lib/pelayan";
import { senaraiSumber } from "@/servis/sumber";
import c from "./cetak.module.css";

interface Props {
  params: Promise<{ locale: string; slug: string; id: string }>;
}

/** Languages of the sheet, in reading order: BM first, EN second, whatever the page locale is. */
const bahasaHelaian = ["ms", "en"] as const;

/** Printable QR sign of one sumber (R14). Pentadbir only (R10). The QR opens that sumber's day view. */
export default async function CetakSumber({ params }: Props) {
  const { locale, slug, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, peranan, pengguna } = konteks;

  if (!kebenaranUntuk(peranan).urusTetapan) {
    // No query runs for this role.
    const t = await getTranslations("tempah.tetapan");
    return <PanelTiadaAkses garis={t("garis")} tajuk={t("tiadaAkses.tajuk")} teks={t("tiadaAkses.teks")} />;
  }

  // Org-scoped, inactive ones included: another organisation's id is simply not in the list.
  const db = await dapatDb();
  const semua = await senaraiSumber(db, { organisasiId: org.id, aktorId: pengguna.id, termasukTidakAktif: true });
  const sumber = semua.find((r) => r.id === id);
  if (sumber === undefined) notFound();

  if (!sumber.aktif) {
    const t = await getTranslations("tempah.tidakTersedia");
    return (
      <PanelTidakTersedia
        garis={t("garis")}
        tajuk={t("tajuk")}
        teks={t("teks")}
        pautan={
          <Link href={`/o/${encodeURIComponent(slug)}`} className={kelasPautan}>
            {t("pautan")}
          </Link>
        }
      />
    );
  }

  const [t, tMs, tEn] = await Promise.all([
    getTranslations("tempah.qr"),
    getTranslations({ locale: bahasaHelaian[0], namespace: "tempah.qr" }),
    getTranslations({ locale: bahasaHelaian[1], namespace: "tempah.qr" }),
  ]);
  const namaHalaman = locale === "en" ? sumber.nama_en : sumber.nama_ms;
  const url = urlQrSumber(urlAsasAplikasi(), slug, sumber.id);
  const svg = svgQr(url, {
    ecc: tetapanQr.ecc,
    zonSenyap: tetapanQr.zonSenyap,
    label: t("labelQr", { nama: namaHalaman }),
  });

  return (
    <main className={c.halaman}>
      <title>{t("tajukLaman", { nama: namaHalaman })}</title>
      <div className={c.alat}>
        <ButangCetak label={t("cetak")} />
        <Link href={`/o/${encodeURIComponent(slug)}/tetapan`} className={c.kembali} prefetch={false}>
          {t("kembali")}
        </Link>
      </div>

      <section className={c.lembaran} aria-label={t("lembaran")}>
        <p className={c.org}>{org.nama}</p>
        <h1 className={c.nama} lang={bahasaHelaian[0]}>
          {sumber.nama_ms}
        </h1>
        <p className={c.namaEn} lang={bahasaHelaian[1]}>
          {sumber.nama_en}
        </p>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the string is built by svgQr from a boolean matrix; the label is escaped there */}
        <div className={c.qr} dangerouslySetInnerHTML={{ __html: svg }} />
        <p className={c.arahan}>
          <span lang={bahasaHelaian[0]}>{tMs("arahan")}</span>
          <span lang={bahasaHelaian[1]}>{tEn("arahan")}</span>
        </p>
        <p className={c.alamat}>
          <span>
            <span lang={bahasaHelaian[0]}>{tMs("alamat")}</span> <span lang={bahasaHelaian[1]}>{tEn("alamat")}</span>
          </span>
          <span className={c.alamatNilai}>{url}</span>
        </p>
      </section>
    </main>
  );
}
