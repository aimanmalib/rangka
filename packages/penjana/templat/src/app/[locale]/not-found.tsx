import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import s from "./aplikasi.module.css";

export default function TiadaDalamLokaliti() {
  const t = useTranslations();

  return (
    <>
      <header className={s.bar}>
        <span className={s.nama}>{t("aplikasi.nama")}</span>
      </header>
      <main className={s.lajur}>
        <h1 className={s.tajuk}>{t("tiada.tajuk")}</h1>
        <p className={s.teks}>{t("tiada.penerangan")}</p>
        <Link href="/" className={s.pautan}>
          {t("tiada.utama")}
        </Link>
      </main>
    </>
  );
}
