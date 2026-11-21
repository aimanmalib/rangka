import s from "@rangka/aplikasi/kulit.module.css";
import { TogolXRay } from "@rangka/aplikasi/xray";
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";

export default async function LamanUtama({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("aplikasi");

  return (
    <>
      <header className={s.bar} data-rangka="bar">
        <span className={s.nama}>{t("nama")}</span>
        <div className={s.kumpulan}>
          <TogolBahasaApp />
          <TogolXRay />
        </div>
      </header>
      <main className={s.lajur}>
        <GarisUkur label={t("garis")} />
        <h1 className={s.tajuk}>{t("tajuk")}</h1>
        <p className={s.teks}>{t("pengenalan")}</p>
      </main>
    </>
  );
}
