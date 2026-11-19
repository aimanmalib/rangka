import a from "@rangka/aplikasi/kulit.module.css";
import { svgQr } from "@rangka/teras";
import { GarisUkur, kelasPautan, PanelTidakTersedia } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { formatMula, labelJenis } from "@/domain/senarai";
import { urlDaftarMasuk } from "@/domain/urlDaftar";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import PapanKod from "@/komponen/PapanKod";
import s from "@/komponen/papan.module.css";
import { tetapanPaparan, tetapanQr } from "@/konfig";
import { dapatDb, muatKonteksOrg, urlAsasAplikasi } from "@/lib/pelayan";
import { bacaSesi } from "@/servis/sesiBaca";
import { bacaTetapanHadir } from "@/servis/tetapan";
import { tutupSesiTindakan } from "./tindakan";

interface Props {
  params: Promise<{ locale: string; slug: string; id: string }>;
}

/**
 * Projector page of one sesi (R6, R9). The server HTML holds no kod: the client component fetches it from the polling
 * endpoint next to this page. The polling interval is read from the organisation settings on every load. The QR is drawn
 * here, inline, from the check-in URL only. An unknown sesi or another organisation's sesi shows one "not available"
 * panel. Names are never shown. P9 checks membership only; roles arrive with task 24.
 */
export default async function PaparanSesi({ params }: Props) {
  const { locale, slug, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi, pengguna, peranan } = konteks;

  const t = await getTranslations("hadir.paparan");
  const db = await dapatDb();
  const hasil = await bacaSesi(db, {
    organisasiId: organisasi.id,
    aktorId: pengguna.id,
    sesiId: id,
    sekarang: Date.now(),
  });
  if (!hasil.ok) {
    return (
      <PanelTidakTersedia
        garis={t("garis")}
        tajuk={t("tidakTersedia.tajuk")}
        teks={t("tidakTersedia.teks")}
        pautan={
          <Link href={`/o/${slug}`} className={kelasPautan}>
            {t("tidakTersedia.pautan")}
          </Link>
        }
      />
    );
  }
  const { sesi } = hasil;
  const tetapan = await bacaTetapanHadir(db, organisasi.id);

  const alamat = urlDaftarMasuk(urlAsasAplikasi(), slug, sesi.id);
  const svg = svgQr(alamat, { ecc: tetapanQr.ecc, zonSenyap: tetapanQr.zonSenyap, label: t("qr") });
  const qr = (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: the string is built by svgQr from a boolean matrix; the label is escaped there
    <div dangerouslySetInnerHTML={{ __html: svg }} />
  );

  return (
    <main className={a.lajur}>
      <title>{`${sesi.tajuk} · ${t("tajuk")}`}</title>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{sesi.tajuk}</h1>
      <p>
        {labelJenis(tetapan.jenisSesi, sesi.jenis, locale)} · {formatMula(sesi.mula, locale, konteks.tetapan.zonMasa)}
      </p>
      <PapanKod
        slug={slug}
        sesiId={sesi.id}
        urlDenyut={`/${locale}/o/${encodeURIComponent(slug)}/sesi/${encodeURIComponent(sesi.id)}/paparan/denyut`}
        saatDenyut={tetapan.saatDenyut}
        segarMs={tetapanPaparan.segarMs}
        saatPutaran={sesi.saat_putaran}
        panjangKod={sesi.panjang_kod}
        qr={qr}
        alamat={alamat}
        bolehTutup={peranan !== "pengguna"}
        tutup={tutupSesiTindakan}
      />
      <p>
        <Link href={`/o/${slug}`} className={s.kembali}>
          {t("kembali")}
        </Link>
      </p>
    </main>
  );
}
