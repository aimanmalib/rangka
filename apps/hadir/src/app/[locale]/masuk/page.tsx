// Hadir sign-in page. The form is shared (@rangka/aplikasi/masuk) and honours ?ke= through sasaranSelamat.

import { propsDemo } from "@rangka/aplikasi/demo";
import { BarRangkaApp } from "@rangka/aplikasi/kulit";
import a from "@rangka/aplikasi/kulit.module.css";
import { BorangMasuk } from "@rangka/aplikasi/masuk";
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { cariSertai } from "@/demo/sertai";
import { routing } from "@/i18n/routing";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import { dapatDb, tetapanDemoAplikasi } from "@/lib/pelayan";

export default async function MasukHadir({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ ke?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();
  await connection(); // read the demo settings per request, never frozen at build time
  const demo = propsDemo(tetapanDemoAplikasi());

  // A `ke` that names the check-in page of a live demo copy offers one "Join this session" button (demo R11).
  // The page passes the rebuilt path, never the raw value.
  const { ke } = await searchParams;
  const sertaiHasil =
    demo === undefined || typeof ke !== "string"
      ? null
      : await cariSertai(await dapatDb(), { ke, sekarang: Date.now() });

  return (
    <>
      <BarRangkaApp namaOrg={t("aplikasi.nama")} togol={<TogolBahasaApp />} />
      <main className={a.lajur}>
        <GarisUkur label={t("hadir.masuk.garis")} />
        <h1 id="tajuk-masuk" className={a.tajuk}>
          {t("masuk.tajuk")}
        </h1>
        <p className={a.teks}>{t("hadir.masuk.pengenalan")}</p>
        <section className={a.kotak} aria-labelledby="tajuk-masuk">
          <Suspense fallback={null}>
            <BorangMasuk
              locale={locale}
              demo={demo}
              {...(sertaiHasil === null ? {} : { sertai: { ke: sertaiHasil.laluan } })}
            />
          </Suspense>
        </section>
      </main>
    </>
  );
}
