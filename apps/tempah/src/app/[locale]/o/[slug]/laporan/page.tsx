import a from "@rangka/aplikasi/kulit.module.css";
import { tarikhDiZon } from "@rangka/teras";
import { GarisUkur } from "@rangka/ui/kerangka";
import { KeadaanKosong, TeksTersembunyi } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import {
  formatJam,
  formatPeratus,
  formatTempoh,
  lebarBar,
  pautanCsv,
  pautanLaporan,
  tarikhLaporanDipilih,
  tempohDipilih,
} from "@/domain/laporanPaparan";
import { jenisTempoh, tempohSebelum, tempohSelepas } from "@/domain/penggunaan";
import { pautanOrg } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import PanelTiadaAkses from "@/kerangka/PanelTiadaAkses";
import { tetapanLaporan } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { laporanPenggunaan } from "@/servis/laporan";
import s from "./laporan.module.css";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Line chevron for the period links; shown on phone only (CSS), the link text is the accessible name. */
function chevron(arah: "kiri" | "kanan") {
  return (
    <svg
      className={s.chevron}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={arah === "kiri" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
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
  const tiadaNilai = (
    <>
      <span aria-hidden="true">{t("tiadaNilai")}</span>
      <TeksTersembunyi>{t("tiadaJam")}</TeksTersembunyi>
    </>
  );
  const sel = (b: { bil: number; minitDitempah: number; minitTersedia: number; peratus: number | null }) => (
    <>
      <td className={s.nombor}>{b.bil}</td>
      <td className={s.nombor}>{formatJam(locale, b.minitDitempah)}</td>
      <td className={s.nombor}>{formatJam(locale, b.minitTersedia)}</td>
      <td className={s.nombor}>
        <span className={s.nilai}>{b.peratus === null ? tiadaNilai : formatPeratus(locale, b.peratus)}</span>
        <span className={s.bar} aria-hidden="true">
          <span className={s.isi} style={{ width: `${lebarBar(b.peratus)}%` }} />
        </span>
      </td>
    </>
  );

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{t("tajuk")}</h1>

      <nav aria-label={t("tempohLabel")}>
        <ul className={s.suis}>
          {jenisTempoh.map((j) => (
            <li key={j}>
              <Link
                href={pautanLaporan(slug, j, tarikh)}
                className={s.pilihan}
                aria-current={j === jenis ? "page" : undefined}
              >
                {t(j)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className={s.pindah}>
        {sebelum === null ? (
          <span className={s.pautanPindah} aria-disabled="true">
            {chevron("kiri")}
            <span className={s.teksPindah}>{t("sebelum")}</span>
          </span>
        ) : (
          <Link href={pautanLaporan(slug, jenis, sebelum.dari)} className={s.pautanPindah} rel="prev">
            {chevron("kiri")}
            <span className={s.teksPindah}>{t("sebelum")}</span>
          </Link>
        )}
        <p className={s.tempoh} aria-live="polite">
          {teksTempoh}
        </p>
        {selepas === null ? (
          <span className={s.pautanPindah} aria-disabled="true">
            <span className={s.teksPindah}>{t("selepas")}</span>
            {chevron("kanan")}
          </span>
        ) : (
          <Link href={pautanLaporan(slug, jenis, selepas.dari)} className={s.pautanPindah} rel="next">
            <span className={s.teksPindah}>{t("selepas")}</span>
            {chevron("kanan")}
          </Link>
        )}
      </div>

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
        <div className={s.bungkus}>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1; axe scrollable-region-focusable) */}
          <section tabIndex={0} aria-label={t("labelSkrol")} className={s.skrol}>
            <table className={s.jadual}>
              <caption className={s.kapsyen}>{t("kapsyen", { tempoh: teksTempoh })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("lajur.sumber")}</th>
                  <th scope="col" className={s.nombor}>
                    {t("lajur.bil")}
                  </th>
                  <th scope="col" className={s.nombor}>
                    {t("lajur.jamDitempah")}
                  </th>
                  <th scope="col" className={s.nombor}>
                    {t("lajur.jamTersedia")}
                  </th>
                  <th scope="col" className={s.nombor}>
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
          <p className={s.nota}>{tc("nota")}</p>
        </div>
      )}

      <p className={s.nota}>{t("nota")}</p>
    </main>
  );
}
