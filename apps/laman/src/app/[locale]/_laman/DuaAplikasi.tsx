import { useLocale, useTranslations } from "next-intl";
import { gambarProduk } from "@/lib/konfigJuri";
import { demoUntukLaman, urlDemoLaman } from "@/lib/konfigLaman";
import b from "../bahagian.module.css";
import TelefonBingkai from "./TelefonBingkai";

const APLIKASI = ["tempah", "hadir"] as const;

// Dua baris berselang-seli: gambar telefon dan teks. Bukan kad.
// Two alternating rows: phone picture and text. Not cards.
export default function DuaAplikasi() {
  const t = useTranslations("laman");
  const locale = useLocale();
  const demo = demoUntukLaman();

  return (
    <section className={b.bahagian} aria-labelledby="tajuk-aplikasi">
      <div className={b.dalam}>
        <h2 id="tajuk-aplikasi" className={b.tajukBesar}>
          {t("aplikasi.tajuk")}
        </h2>
        {APLIKASI.map((kunci, i) => {
          const gambar = gambarProduk(kunci, "telefon", locale);
          const d = demo.find((x) => x.kunci === kunci && x.sedia);
          return (
            <div key={kunci} className={i % 2 === 0 ? b.baris : `${b.baris} ${b.songsang}`}>
              <div className={b.gambarBaris}>
                <TelefonBingkai
                  src={gambar.src}
                  lebar={gambar.lebar}
                  tinggi={gambar.tinggi}
                  alt={t(`aplikasi.${kunci}.alt`)}
                />
              </div>
              <div className={b.teksBaris}>
                <h3 className={b.tajukKecil}>{t(`aplikasi.${kunci}.nama`)}</h3>
                <p className={b.teks}>{t(`aplikasi.${kunci}.teks`)}</p>
                {d !== undefined && (
                  <a href={urlDemoLaman(d, locale)} className={b.pautanTeks}>
                    {t(`cuba.${kunci}`)}
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
