import { GarisUkur } from "@rangka/ui/kerangka";
import { useLocale, useTranslations } from "next-intl";
import { demoUntukLaman, urlDemoLaman } from "@/lib/konfigLaman";
import s from "../laman.module.css";

export default function Hero() {
  const t = useTranslations();
  const locale = useLocale();
  const demoSedia = demoUntukLaman().filter((d) => d.sedia);

  return (
    <section className={s.hero} aria-labelledby="tajuk-laman">
      <GarisUkur label={t("laman.garis")} />
      <h1 id="tajuk-laman" className={s.tajuk}>
        <span className={s.barisTajuk}>{t("laman.tajukA")}</span>
        <span className={s.barisTajuk}>{t("laman.tajukB")}</span>
      </h1>
      <p className={s.pengenalan}>{t("laman.pengenalan")}</p>
      <div className={s.pautanHero}>
        {demoSedia.map((d, i) => (
          <a
            key={d.kunci}
            href={urlDemoLaman(d, locale)}
            className={i === 0 ? s.butangUtama : s.butangKedua}
            data-cta={d.kunci}
          >
            {t(`laman.cuba.${d.kunci}`)}
          </a>
        ))}
        <a href={`/${locale}/komponen`} className={s.pautanSenyap}>
          {t("komponen.pautan")}
        </a>
      </div>
    </section>
  );
}
