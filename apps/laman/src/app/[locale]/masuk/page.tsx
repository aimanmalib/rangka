// apps/laman/src/app/[locale]/masuk/page.tsx
// Sign-in page — server component wrapper.
// Renders the client-side BorangMasuk inside a centred layout.

import { isLokaliti } from "@rangka/teras";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
    <main className={styles.halaman}>
      <section className={styles.kotak} aria-labelledby="tajuk-masuk">
        <h1 id="tajuk-masuk" className={styles.tajuk}>
          {t("tajuk")}
        </h1>
        <BorangMasuk locale={locale} />
      </section>
    </main>
  );
}
