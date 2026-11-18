// Tempah sign-in page. The form is shared (@rangka/aplikasi/masuk) and honours ?ke= through sasaranSelamat.

import { BarRangkaApp } from "@rangka/aplikasi/kulit";
import a from "@rangka/aplikasi/kulit.module.css";
import { BorangMasuk } from "@rangka/aplikasi/masuk";
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { routing } from "@/i18n/routing";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import s from "./masuk.module.css";

export default async function MasukTempah({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <>
      <BarRangkaApp namaOrg={t("aplikasi.nama")} togol={<TogolBahasaApp />} />
      <main className={a.lajur}>
        <GarisUkur label={t("tempah.masuk.garis")} />
        <h1 id="tajuk-masuk" className={a.tajuk}>
          {t("masuk.tajuk")}
        </h1>
        <p className={a.teks}>{t("tempah.masuk.pengenalan")}</p>
        <section className={s.kotak} aria-labelledby="tajuk-masuk">
          <Suspense fallback={null}>
            <BorangMasuk locale={locale} />
          </Suspense>
        </section>
      </main>
    </>
  );
}
