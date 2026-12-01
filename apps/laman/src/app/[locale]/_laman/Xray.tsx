import peratus from "@rangka/aplikasi/xray/peratus.json" with { type: "json" };
import { useFormatter, useTranslations } from "next-intl";
import b from "../bahagian.module.css";

const APLIKASI = ["tempah", "hadir"] as const;

// Bahagian X-ray: satu palang mendatar setiap aplikasi, lebar = peratus rangka. Angka dari peratus.json.
// X-ray section: one horizontal bar per app, width = skeleton percentage. Numbers come from peratus.json.
export default function Xray() {
  const t = useTranslations("laman");
  const format = useFormatter();

  return (
    <section className={b.bahagian} aria-labelledby="tajuk-xray">
      <div className={b.dalam}>
        <h2 id="tajuk-xray" className={b.tajukBesar}>
          {t("xray.tajuk")}
        </h2>
        <p className={b.teks}>{t("xray.teks")}</p>
        <ul className={b.palangSenarai}>
          {APLIKASI.map((kunci) => {
            const a = peratus[kunci];
            return (
              <li key={kunci} className={b.palangItem}>
                <p className={b.palangLabel}>
                  {t("xray.peratus", { peratus: a.peratusRangka, aplikasi: t(`aplikasi.${kunci}.nama`) })}
                </p>
                <div className={b.palangTrek} aria-hidden="true">
                  <div className={b.palangIsi} style={{ width: `${a.peratusRangka}%` }} />
                </div>
                <p className={b.kaedah}>
                  {t("xray.kaedah", {
                    rangka: format.number(a.rangka.baris),
                    baris: format.number(a.aplikasi.baris),
                  })}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
