import s from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import Pautan from "@/kerangka/Pautan";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";

export default async function LamanUtama({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("aplikasi");

  return (
    <>
      <header className={s.bar}>
        <span className={s.nama}>{t("nama")}</span>
        <TogolBahasaApp />
      </header>
      <main className={s.lajur}>
        <GarisUkur label={t("garis")} />
        <h1 className={s.tajuk}>{t("tajuk")}</h1>
        <p className={s.teks}>{t("pengenalan")}</p>
        <Pautan href="/barang" locale={locale} className={s.pautan}>
          {t("keKatalog")}
        </Pautan>
      </main>
    </>
  );
}
