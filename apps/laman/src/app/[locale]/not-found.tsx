import { GarisUkur } from "@rangka/ui/kerangka";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import s from "./tiada.module.css";

export default function TiadaLaman() {
  const t = useTranslations("tiada");
  const tRangka = useTranslations("rangka");

  return (
    <div>
      <header className={s.bar}>
        <span className={s.nama}>{tRangka("nama")}</span>
      </header>
      <main className={s.lajur}>
        <GarisUkur label={t("garis")} />
        <h1 className={s.tajuk}>{t("tajuk")}</h1>
        <p className={s.teks}>{t("penerangan")}</p>
        <nav className={s.pautan} aria-label={t("navigasi")}>
          <Link href="/" className={s.pautanUtama}>
            {t("utama")}
          </Link>
          <Link href="/masuk" className={s.pautanKedua}>
            {t("masuk")}
          </Link>
        </nav>
      </main>
    </div>
  );
}
