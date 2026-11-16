// apps/laman/src/app/[locale]/masuk/page.tsx
// Sign-in page — server component wrapper.
// Left-aligned layout with org bar and measuring line above login form.

import { isLokaliti } from "@rangka/teras";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import GarisUkur from "../GarisUkur";
import BarRangka from "../o/[slug]/BarRangka";
import BorangMasuk from "./BorangMasuk";
import styles from "./masuk.module.css";

interface Props {
  params: Promise<{ locale: string }>;
}

export default async function MasukLaman({ params }: Props) {
  const { locale } = await params;

  if (!isLokaliti(locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const t = await getTranslations("masuk");

  return (
    <div>
      <BarRangka namaOrg="" logo="" />
      <main className={styles.halaman}>
        <GarisUkur label="rangka · masuk" />
        <h1 id="tajuk-masuk" className={styles.tajuk}>
          {t("tajuk")}
        </h1>
        <section className={styles.kotak} aria-labelledby="tajuk-masuk">
          <Suspense fallback={null}>
            <BorangMasuk locale={locale} />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
