// Attendance report (R13, R10): the sesi of a week or month with counts per sesi, and per person. Pentadbir only: any
// other role gets the refusal panel and no query runs, so the HTML holds no figure, no title and no name. Names appear
// in the per-person table only. Not-final sesi (open, or not yet started) are shown with a text tag and never enter the
// total or a per-person percentage. The period controls and the table rules are shared with Tempah.

import a from "@rangka/aplikasi/kulit.module.css";
import { formatPeratus, formatTempoh, lebarBar, tarikhDiZon, tarikhLaporanDipilih, tempohDipilih } from "@rangka/teras";
import { kelasPautan, PanelTiadaAkses } from "@rangka/ui/kerangka";
import { KeadaanKosong, KepalaLaporan, TeksTersembunyi } from "@rangka/ui/komponen";
import j from "@rangka/ui/komponen/jadualLaporan.module.css";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { formatMulaRingkas } from "@/domain/mulaRingkas";
import { labelJenis } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { EksportLaporan } from "@/komponen/EksportLaporan";
import { tetapanLaporan } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { lihatLaporanHadir } from "@/servis/laporan";
import { bacaTetapanHadir } from "@/servis/tetapan";
import s from "./laporan.module.css";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LaporanHadir({ params, searchParams }: Props) {
  const sekarang = Date.now(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, tetapan, peranan, pengguna } = konteks;
  const kebenaran = kebenaranUntuk(peranan);
  const t = await getTranslations("hadir.laporan");

  if (!kebenaran.lihatLaporan) {
    // No query runs for this role (the service would refuse anyway).
    return (
      <PanelTiadaAkses
        garis={t("garis")}
        tajuk={t("tiadaAkses.tajuk")}
        teks={t("tiadaAkses.teks")}
        pautan={
          <Link href={`/o/${slug}`} className={kelasPautan}>
            {t("tiadaAkses.pulang")}
          </Link>
        }
      />
    );
  }

  const sp = await searchParams;
  const { mulaMinggu, tempohLalai, hadSesi } = tetapanLaporan;
  const jenis = tempohDipilih(sp.tempoh, tempohLalai);
  const hariIni = tarikhDiZon(new Date(sekarang), tetapan.zonMasa);
  const tarikh = tarikhLaporanDipilih(sp.tarikh, hariIni, mulaMinggu);

  const db = await dapatDb();
  const hasil = await lihatLaporanHadir(db, {
    organisasiId: org.id,
    aktorId: pengguna.id,
    jenis,
    tarikh,
    sekarang,
    mulaMinggu,
    hadSesi,
  });
  if (!hasil.ok) notFound(); // unreachable: the date and the first weekday were validated above

  const { tempoh, sebelum, selepas, zonMasa, sesi, orang, jumlah, dipotong } = hasil;
  const { jenisSesi } = await bacaTetapanHadir(db, org.id);
  const teksTempoh = formatTempoh(locale, tempoh);
  const periode = { jenis, tarikh, sebelum, selepas, teks: teksTempoh };
  const eksport = { locale, slug, jenis, tarikh, teksTempoh, kelasSubtajuk: s.subtajuk };

  const peratusSel = (peratus: number | null) => (
    <td
      className={`${j.nombor} ${s.peratusSel}`}
      data-lajur="peratus"
      data-nilai={peratus === null ? "" : String(peratus)}
    >
      <span className={j.nilai}>
        {peratus === null ? (
          <>
            <span aria-hidden="true">{t("tiadaNilai")}</span>
            <TeksTersembunyi>{t("tiadaPeratus")}</TeksTersembunyi>
          </>
        ) : (
          formatPeratus(locale, peratus)
        )}
      </span>
      <span className={j.bar} aria-hidden="true">
        <span className={j.isi} style={{ width: `${lebarBar(peratus)}%` }} />
      </span>
    </td>
  );
  const nombor = (kunci: string, nilai: number): ReactNode => (
    <td className={j.nombor} data-lajur={kunci}>
      {nilai}
    </td>
  );
  // A short visible header; where it is shortened, the full text is the accessible name (and the hover title).
  const kepala = (kunci: string, pendek: string, penuh?: string): ReactNode => (
    <th scope="col" className={j.nombor} data-lajur={kunci}>
      {penuh === undefined ? (
        pendek
      ) : (
        <>
          <span aria-hidden="true" title={penuh}>
            {pendek}
          </span>
          <TeksTersembunyi>{penuh}</TeksTersembunyi>
        </>
      )}
    </th>
  );
  const tahunTempoh = Number(tempoh.dari.slice(0, 4));

  return (
    <main className={a.lajur}>
      <KepalaLaporan teks={t} kelasTajuk={a.tajuk} Pautan={Link} slug={slug} tempoh={periode} />

      {sesi.length === 0 ? (
        <>
          <KeadaanKosong
            tajuk={t("kosong.tajuk")}
            teks={t("kosong.teks")}
            tindakan={
              kebenaran.bukaSesi ? (
                <Link href={`/o/${slug}/sesi/baharu`} className={a.pautan}>
                  {t("kosong.pautan")}
                </Link>
              ) : undefined
            }
          />
          <EksportLaporan {...eksport} ada={false} />
        </>
      ) : (
        <>
          {dipotong && (
            <p className={j.nota} data-dipotong>
              {t("dipotong", { had: hadSesi })}
            </p>
          )}

          <section className={s.bahagian} aria-labelledby="laporan-sesi">
            <h2 id="laporan-sesi" className={s.subtajuk}>
              {t("tajukSesi")}
            </h2>
            <div className={j.bungkus}>
              {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1; axe scrollable-region-focusable) */}
              <section tabIndex={0} aria-label={t("labelSkrolSesi")} className={j.skrol} data-skrol="sesi">
                <table className={`${j.jadual} ${s.jadualHadir}`} data-jadual="sesi">
                  <caption className={j.kapsyen}>{t("kapsyenSesi", { tempoh: teksTempoh })}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("lajur.sesi")}</th>
                      {kepala("dijangka", t("lajur.dijangka"))}
                      {kepala("hadir", t("lajur.hadir"))}
                      {kepala("lewat", t("lajur.lewat"))}
                      {kepala("tidakHadir", t("lajur.tidakHadir"))}
                      {kepala("tambahan", t("lajur.tambahan"))}
                      {kepala("peratus", t("lajur.peratus"), t("lajurPenuh.peratus"))}
                    </tr>
                  </thead>
                  <tbody>
                    {sesi.map((b) => {
                      const mula = formatMulaRingkas(b.mula, locale, zonMasa, tahunTempoh);
                      return (
                        <tr key={b.sesiId} data-sesi={b.sesiId} data-muktamad={b.muktamad ? "ya" : "tidak"}>
                          <th scope="row">
                            <span className={s.tajukSesi}>{b.tajuk}</span>
                            <span className={s.kedua}>
                              <span data-lajur="jenis">{labelJenis(jenisSesi, b.jenis, locale)}</span>
                              {" · "}
                              <span data-lajur="mula" className={s.mula}>
                                <time dateTime={mula.iso}>{mula.teks}</time>
                              </span>
                              {!b.muktamad && (
                                <>
                                  {" "}
                                  <span className={s.tag} data-belum-muktamad>
                                    {t("belumMuktamad")}
                                  </span>
                                </>
                              )}
                            </span>
                          </th>
                          {nombor("dijangka", b.y)}
                          {nombor("hadir", b.hadir)}
                          {nombor("lewat", b.lewat)}
                          {nombor("tidakHadir", b.tidakHadir)}
                          {nombor("tambahan", b.tambahan)}
                          {peratusSel(b.peratus)}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot data-jumlah="sesi">
                    <tr>
                      <th scope="row">{t("jumlahMuktamad")}</th>
                      {nombor("dijangka", jumlah.y)}
                      {nombor("hadir", jumlah.hadir)}
                      {nombor("lewat", jumlah.lewat)}
                      {nombor("tidakHadir", jumlah.tidakHadir)}
                      {nombor("tambahan", jumlah.tambahan)}
                      {peratusSel(jumlah.peratus)}
                    </tr>
                    {jumlah.bilBelumMuktamad > 0 && (
                      <tr>
                        <td colSpan={7} className={s.catatanJumlah} data-lajur="catatan">
                          {t("belumMuktamadBil", { bil: jumlah.bilBelumMuktamad })}
                        </td>
                      </tr>
                    )}
                  </tfoot>
                </table>
              </section>
            </div>
          </section>

          <section className={s.bahagian} aria-labelledby="laporan-orang">
            <h2 id="laporan-orang" className={s.subtajuk}>
              {t("tajukOrang")}
            </h2>
            {orang.length === 0 ? (
              <p className={j.nota}>{t("tiadaOrang")}</p>
            ) : (
              <div className={j.bungkus}>
                {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1; axe scrollable-region-focusable) */}
                <section tabIndex={0} aria-label={t("labelSkrolOrang")} className={j.skrol} data-skrol="orang">
                  <table className={`${j.jadual} ${s.jadualHadir}`} data-jadual="orang">
                    <caption className={j.kapsyen}>{t("kapsyenOrang", { tempoh: teksTempoh })}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t("lajur.nama")}</th>
                        {kepala("dijangka", t("lajur.dijangka"), t("lajurPenuh.dijangkaOrang"))}
                        {kepala("hadirJumlah", t("lajur.hadir"), t("lajurPenuh.hadirOrang"))}
                        {kepala("lewat", t("lajur.lewat"), t("lajurPenuh.lewatOrang"))}
                        {kepala("peratus", t("lajur.peratus"), t("lajurPenuh.peratus"))}
                        {kepala("belumMuktamad", t("lajur.belumMuktamad"), t("lajurPenuh.belumMuktamad"))}
                      </tr>
                    </thead>
                    <tbody>
                      {orang.map((o) => (
                        <tr key={o.penggunaId} data-orang={o.penggunaId}>
                          <th scope="row">{o.nama}</th>
                          {nombor("dijangka", o.dijangka)}
                          {nombor("hadirJumlah", o.hadirJumlah)}
                          {nombor("lewat", o.lewat)}
                          {peratusSel(o.peratus)}
                          {nombor("belumMuktamad", o.belumMuktamad)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            )}
          </section>

          <EksportLaporan {...eksport} ada />

          <p className={j.nota}>{t("nota")}</p>
          <p className={j.nota}>{t("notaLajur")}</p>
        </>
      )}
    </main>
  );
}
