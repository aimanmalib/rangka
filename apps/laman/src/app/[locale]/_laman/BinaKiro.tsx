import { useFormatter, useTranslations } from "next-intl";
import angka from "@/lib/angka.json" with { type: "json" };
import { konfigLaman, pilihanAngka } from "@/lib/konfigLaman";
import b from "../bahagian.module.css";

const BARIS = ["sesiLog", "kredit", "spec", "hookEjen", "logHook", "steering", "mcpAlat", "ejen"] as const;

export default function BinaKiro() {
  const t = useTranslations("laman.kiro");
  const format = useFormatter();
  const { pautan } = konfigLaman;

  return (
    <section className={b.bahagian} aria-labelledby="tajuk-kiro">
      <div className={b.dalam}>
        <h2 id="tajuk-kiro" className={b.tajukBesar}>
          {t("tajuk")}
        </h2>
        <p className={b.teks}>{t("teks")}</p>
        <dl className={b.angka} aria-label={t("label")}>
          {BARIS.map((kunci) => (
            <div key={kunci} className={b.angkaBaris}>
              <dt className={b.angkaIstilah}>{t(kunci)}</dt>
              <dd className={b.angkaNilai}>{format.number(angka[kunci], pilihanAngka(kunci))}</dd>
            </div>
          ))}
        </dl>
        <p className={b.pautanBaris}>
          <a href={pautan.kiro} className={b.pautanTeks}>
            {t("pautanKiro")}
          </a>
          <a href={pautan.sesi} className={b.pautanTeks}>
            {t("pautanSesi")}
          </a>
        </p>
      </div>
    </section>
  );
}
