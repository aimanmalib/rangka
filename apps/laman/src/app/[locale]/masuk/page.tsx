// apps/laman/src/app/[locale]/masuk/page.tsx
// Sign-in page — server component wrapper.
// Left-aligned layout with org bar and measuring line above login form.

import { BorangMasuk } from "@rangka/aplikasi/masuk";
import { isLokaliti } from "@rangka/teras";
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import BarRangkaLaman from "@/kerangka/BarRangkaLaman";
import styles from "./masuk.module.css";
import PautanDemo from "./PautanDemo";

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
      <BarRangkaLaman namaOrg="" logo="" />
      <main className={styles.halaman}>
        <GarisUkur label={t("garis")} />
        <h1 id="tajuk-masuk" className={styles.tajuk}>
          {t("tajuk")}
        </h1>
        <PautanDemo />
        <section className={styles.kotak} aria-labelledby="tajuk-masuk">
          <Suspense fallback={null}>
            <BorangMasuk locale={locale} />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
