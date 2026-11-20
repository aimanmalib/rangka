import a from "@rangka/aplikasi/kulit.module.css";
import {
  formatPeratus,
  formatTempoh,
  lebarBar,
  tarikhDiZon,
  tarikhLaporanDipilih,
  tempohDipilih,
  tempohSebelum,
  tempohSelepas,
} from "@rangka/teras";
import { PanelTiadaAkses } from "@rangka/ui/kerangka";
import { KeadaanKosong, KepalaLaporan, TeksTersembunyi } from "@rangka/ui/komponen";
import j from "@rangka/ui/komponen/jadualLaporan.module.css";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { formatJam, pautanCsv } from "@/domain/laporanPaparan";
import { pautanOrg } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { tetapanLaporan } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { laporanPenggunaan } from "@/servis/laporan";
import s from "./laporan.module.css";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Utilisation per sumber for a week or a month (R13). Pentadbir only (R10): any other role gets a refusal and no figures. */
export default async function Laporan({ params, searchParams }: Props) {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, tetapan, peranan, pengguna } = konteks;
  const kebenaran = kebenaranUntuk(peranan);
  const t = await getTranslations("tempah.laporan");
  const tc = await getTranslations("tempah.laporan.csv");

  if (!kebenaran.lihatLaporan) {
    // No query runs for this role (the service would throw anyway).
    return <PanelTiadaAkses garis={t("garis")} tajuk={t("tiadaAkses.tajuk")} teks={t("tiadaAkses.teks")} />;
  }

  const sp = await searchParams;
  const { mulaMinggu, tempohLalai } = tetapanLaporan;
  const jenis = tempohDipilih(sp.tempoh, tempohLalai);
  const hariIni = tarikhDiZon(sekarang, tetapan.zonMasa);
  const tarikh = tarikhLaporanDipilih(sp.tarikh, hariIni, mulaMinggu);

  const hasil = await laporanPenggunaan(await dapatDb(), {
    organisasiId: org.id,
    aktorId: pengguna.id,
    jenis,
    tarikh,
    mulaMinggu,
  });
  if (!hasil.ok) notFound(); // unreachable: the date and the first weekday were validated above

  const { tempoh, baris, jumlah } = hasil;
  const sebelum = tempohSebelum(jenis, tempoh);
  const selepas = tempohSelepas(jenis, tempoh);
  const teksTempoh = formatTempoh(locale, tempoh);
  const periode = { jenis, tarikh, sebelum, selepas, teks: teksTempoh };
  const tiadaNilai = (
    <>
      <span aria-hidden="true">{t("tiadaNilai")}</span>
      <TeksTersembunyi>{t("tiadaJam")}</TeksTersembunyi>
    </>
  );
  const sel = (b: { bil: number; minitDitempah: number; minitTersedia: number; peratus: number | null }) => (
    <>
      <td className={j.nombor}>{b.bil}</td>
      <td className={j.nombor}>{formatJam(locale, b.minitDitempah)}</td>
      <td className={j.nombor}>{formatJam(locale, b.minitTersedia)}</td>
      <td className={j.nombor}>
        <span className={j.nilai}>{b.peratus === null ? tiadaNilai : formatPeratus(locale, b.peratus)}</span>
        <span className={j.bar} aria-hidden="true">
          <span className={j.isi} style={{ width: `${lebarBar(b.peratus)}%` }} />
        </span>
      </td>
    </>
  );

  return (
    <main className={a.lajur}>
      <KepalaLaporan teks={t} kelasTajuk={a.tajuk} Pautan={Link} slug={slug} tempoh={periode} />

      {baris.length === 0 ? (
        <KeadaanKosong
          tajuk={t("kosong.tajuk")}
          teks={t("kosong.teks")}
          tindakan={
            kebenaran.urusTetapan ? (
              <Link href={pautanOrg(slug, "tetapan")} className={a.pautan}>
                {t("kosong.pautan")}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className={j.bungkus}>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1; axe scrollable-region-focusable) */}
          <section tabIndex={0} aria-label={t("labelSkrol")} className={j.skrol}>
            <table className={j.jadual}>
              <caption className={j.kapsyen}>{t("kapsyen", { tempoh: teksTempoh })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("lajur.sumber")}</th>
                  <th scope="col" className={j.nombor}>
                    {t("lajur.bil")}
                  </th>
                  <th scope="col" className={j.nombor}>
                    {t("lajur.jamDitempah")}
                  </th>
                  <th scope="col" className={j.nombor}>
                    {t("lajur.jamTersedia")}
                  </th>
                  <th scope="col" className={j.nombor}>
                    {t("lajur.penggunaan")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={b.sumberId}>
                    <th scope="row">
                      {locale === "en" ? b.nama_en : b.nama_ms}
                      {!b.aktif && <span className={s.tidakAktif}>{t("tidakAktif")}</span>}
                    </th>
                    {sel(b)}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{t("jumlah")}</th>
                  {sel(jumlah)}
                </tr>
              </tfoot>
            </table>
          </section>
        </div>
      )}

      {baris.length > 0 && (
        <div className={s.eksport}>
          {/* A plain link: the response is a file, so no router, no prefetch. */}
          <a href={pautanCsv(locale, slug, jenis, tarikh)} download className={s.muatTurun}>
            {tc("butang")}
            <TeksTersembunyi> {tc("tempohTersembunyi", { tempoh: teksTempoh })}</TeksTersembunyi>
          </a>
          <p className={j.nota}>{tc("nota")}</p>
        </div>
      )}

      <p className={j.nota}>{t("nota")}</p>
    </main>
  );
}
