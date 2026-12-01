import { useTranslations } from "next-intl";
import b from "../bahagian.module.css";

export default function Masalah() {
  const t = useTranslations("laman.masalah");

  return (
    <section className={b.bahagian} aria-labelledby="tajuk-masalah">
      <div className={b.dalam}>
        <h2 id="tajuk-masalah" className={b.tajukBesar}>
          {t("tajuk")}
        </h2>
        <p className={b.teks}>{t("teks")}</p>
        <p className={b.sumber}>{t("sumber")}</p>
      </div>
    </section>
  );
}
