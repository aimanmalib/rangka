// Screen for R1, R2 (spec pinjam): the item catalogue. No item storage exists yet, so it is always empty.

import s from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur } from "@rangka/ui/kerangka";
import { KeadaanKosong } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import Pautan from "@/kerangka/Pautan";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";

export default async function SkrinBarang({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("skrin.barang");
  const ta = await getTranslations("aplikasi");

  return (
    <>
      <header className={s.bar}>
        <span className={s.nama}>{ta("nama")}</span>
        <TogolBahasaApp />
      </header>
      <main className={s.lajur}>
        <GarisUkur label={t("garis")} />
        <h1 className={s.tajuk}>{t("tajuk")}</h1>
        <p className={s.teks}>{t("keterangan")}</p>
        <KeadaanKosong tajuk={t("kosong.tajuk")} teks={t("kosong.teks")} ikon="senarai" />
        <Pautan href="/" locale={locale} className={s.pautan}>
          {t("balik")}
        </Pautan>
      </main>
    </>
  );
}
