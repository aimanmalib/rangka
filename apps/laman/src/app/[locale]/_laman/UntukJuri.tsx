import { useLocale, useMessages, useTranslations } from "next-intl";
import { urlVideo, type VideoLaman } from "@/lib/konfigJuri";
import { demoUntukLaman, konfigLaman, urlDemoLaman } from "@/lib/konfigLaman";
import b from "../bahagian.module.css";
import j from "../juri.module.css";
import Resit from "./Resit";
import Soalan from "./Soalan";

const KRITERIA = ["impak", "teknologi", "reka", "inovasi", "persembahan"] as const;

export default function UntukJuri({ video = konfigLaman.video }: { video?: VideoLaman }) {
  const t = useTranslations("laman.juri");
  const locale = useLocale();
  const demo = demoUntukLaman();
  const urlApp = (kunci: string): string | null => {
    const d = demo.find((x) => x.kunci === kunci && x.sedia);
    return d === undefined ? null : urlDemoLaman(d, locale);
  };
  const urlTempah = urlApp("tempah");
  const urlHadir = urlApp("hadir");
  const urlFilem = urlVideo(video);
  // The steps are the keys langkah1, langkah2 … present in the message file, in numeric order.
  const juri = (useMessages() as { laman?: { juri?: Record<string, unknown> } }).laman?.juri ?? {};
  const kunciLangkah = Object.keys(juri)
    .filter((k) => /^langkah\d+$/.test(k))
    .sort((a, c) => Number(a.slice(7)) - Number(c.slice(7)));
  const pautanLangkah: Record<string, { url: string | null; teks: string } | undefined> = {
    langkah1: { url: urlTempah, teks: "bukaTempah" },
    langkah4: { url: urlHadir, teks: "bukaHadir" },
  };

  return (
    <section id="untuk-juri" className={j.jalur} aria-labelledby="tajuk-juri">
      <div className={b.dalam}>
        <h2 id="tajuk-juri" className={j.tajukBesar}>
          {t("tajuk")}
        </h2>
        <p className={j.teks}>{t("pengenalan")}</p>
        {urlFilem !== null && (
          <a href={urlFilem} className={j.pautan} target="_blank" rel="noopener noreferrer" data-video="">
            {t("video")}
          </a>
        )}
        <h3 className={j.tajukKecil}>{t("langkahTajuk")}</h3>
        <ol className={j.langkah}>
          {kunciLangkah.map((kunci) => {
            const pautan = pautanLangkah[kunci];
            return (
              <li key={kunci}>
                {t(kunci)}
                {pautan !== undefined && pautan.url !== null && (
                  <a href={pautan.url} className={j.pautan}>
                    {t(pautan.teks)}
                  </a>
                )}
              </li>
            );
          })}
        </ol>
        <Soalan />
        <h3 id="tajuk-kriteria" className={j.tajukKecil}>
          {t("kriteriaTajuk")}
        </h3>
        <table className={j.jadual} aria-labelledby="tajuk-kriteria">
          <thead>
            <tr>
              <th scope="col">{t("kolumKriteria")}</th>
              <th scope="col">{t("kolumLihat")}</th>
            </tr>
          </thead>
          <tbody>
            {KRITERIA.map((kunci) => (
              <tr key={kunci}>
                <th scope="row" className={j.namaKriteria}>
                  {t(`kriteria.${kunci}.nama`)}
                </th>
                <td>{t(`kriteria.${kunci}.lihat`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Resit />
      </div>
    </section>
  );
}
