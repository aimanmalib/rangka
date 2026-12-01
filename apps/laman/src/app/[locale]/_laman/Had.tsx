import { useTranslations } from "next-intl";
import b from "../bahagian.module.css";

const HAD = ["satu", "dua", "tiga", "empat"] as const;

export default function Had() {
  const t = useTranslations("laman.had");

  return (
    <section className={b.bahagian} aria-labelledby="tajuk-had">
      <div className={b.dalam}>
        <h2 id="tajuk-had" className={b.tajukBesar}>
          {t("tajuk")}
        </h2>
        <ul className={b.senaraiTeks}>
          {HAD.map((kunci) => (
            <li key={kunci}>{t(kunci)}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
