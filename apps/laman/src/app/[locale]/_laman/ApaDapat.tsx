import { getTranslations } from "next-intl/server";
import r from "../rangka.module.css";

const KUNCI_ASAS = ["peranan", "tetapan", "dwibahasa"] as const;

export default async function ApaDapat() {
  const t = await getTranslations("laman.asas");

  return (
    <section className={r.bahagian} aria-labelledby="tajuk-asas">
      <h2 id="tajuk-asas" className={r.tajukBahagian}>
        {t("tajuk")}
      </h2>
      <ul className={r.senarai}>
        {KUNCI_ASAS.map((k) => (
          <li key={k} className={r.panel}>
            <h3 className={r.tajukKecil}>{t(`${k}.tajuk`)}</h3>
            <p className={r.teks}>{t(`${k}.teks`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
