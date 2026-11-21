import { getTranslations } from "next-intl/server";
import { demoUntukLaman, urlDemoLaman } from "@/lib/konfigLaman";
import r from "../rangka.module.css";

export default async function CubaDemo({ locale }: { locale: string }) {
  const t = await getTranslations("laman.demo");
  const senarai = demoUntukLaman();

  return (
    <section className={r.bahagian} aria-labelledby="tajuk-demo">
      <h2 id="tajuk-demo" className={r.tajukBahagian}>
        {t("tajuk")}
      </h2>
      <ul className={r.senarai}>
        {senarai.map((d) => (
          <li key={d.kunci} className={r.panel}>
            <div className={r.demo}>
              <h3 id={`demo-${d.kunci}-nama`} className={r.tajukKecil}>
                {t(`${d.kunci}.nama`)}
              </h3>
              <p className={r.teks}>{t(`${d.kunci}.teks`)}</p>
              {d.sedia ? (
                <a
                  id={`demo-${d.kunci}-pautan`}
                  href={urlDemoLaman(d, locale)}
                  className={r.pautanDemo}
                  aria-labelledby={`demo-${d.kunci}-pautan demo-${d.kunci}-nama`}
                >
                  {t("buka")}
                </a>
              ) : (
                <p className={r.belumSedia}>{t("belumSedia")}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
