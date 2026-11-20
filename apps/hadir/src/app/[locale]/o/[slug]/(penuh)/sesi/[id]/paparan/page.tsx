import a from "@rangka/aplikasi/kulit.module.css";
import { svgQr } from "@rangka/teras";
import { GarisUkur } from "@rangka/ui/kerangka";
import { getTranslations } from "next-intl/server";
import { boleh, kebenaran } from "@/domain/izin";
import { formatMula, labelJenis } from "@/domain/senarai";
import { urlDaftarMasuk } from "@/domain/urlDaftar";
import { Link } from "@/i18n/navigation";
import PapanKod from "@/komponen/PapanKod";
import s from "@/komponen/papan.module.css";
import { tetapanPaparan, tetapanQr } from "@/konfig";
import { muatHalamanSesi, type Props } from "@/lib/halamanSesi";
import { dapatDb, urlAsasAplikasi } from "@/lib/pelayan";
import { bacaSesiPaparan } from "@/servis/sesiBaca";
import { bacaTetapanHadir } from "@/servis/tetapan";
import { tutupSesiTindakan } from "./tindakan";

/**
 * Projector page of one sesi (R6, R9). The server HTML holds no kod: the client component fetches it from the polling
 * endpoint next to this page. The polling interval is read from the organisation settings on every load. The QR is drawn
 * here, inline, from the check-in URL only. An unknown sesi or another organisation's sesi shows one "not available"
 * panel. A role that may not show this sesi's kod (R10) gets the refusal panel and nothing of the sesi. Names are never shown.
 */
export default async function PaparanSesi(props: Props) {
  const halaman = await muatHalamanSesi(props, "hadir.paparan", bacaSesiPaparan);
  if ("papar" in halaman) return halaman.papar;
  const { konteks, locale, slug, hasil } = halaman;
  const { organisasi, pengguna, peranan } = konteks;

  const t = await getTranslations("hadir.paparan");
  const db = await dapatDb();
  const { sesi } = hasil;
  const tetapan = await bacaTetapanHadir(db, organisasi.id);

  const lihatSenarai = kebenaran(peranan).lihatSenarai;
  const alamat = urlDaftarMasuk(urlAsasAplikasi(), slug, sesi.id);
  const svg = svgQr(alamat, { ecc: tetapanQr.ecc, zonSenyap: tetapanQr.zonSenyap, label: t("qr") });
  const qr = (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: the string is built by svgQr from a boolean matrix; the label is escaped there
    <div dangerouslySetInnerHTML={{ __html: svg }} />
  );

  return (
    <main className={s.halaman}>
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
        bolehTutup={boleh(peranan, "tutupSesi", { pemilik: sesi.pembuka_id === pengguna.id })}
        tutup={tutupSesiTindakan}
      />
      <p>
        <Link
          href={lihatSenarai ? `/o/${slug}/sesi/${encodeURIComponent(sesi.id)}` : `/o/${slug}`}
          className={s.kembali}
        >
          {lihatSenarai ? t("kembaliKehadiran") : t("kembali")}
        </Link>
      </p>
    </main>
  );
}
