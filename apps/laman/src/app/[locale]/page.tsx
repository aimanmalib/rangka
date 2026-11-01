import { isLokaliti, lokaliti } from "@rangka/teras";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";

interface Props {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return lokaliti.map((locale) => ({ locale }));
}

export default async function LamanUtama({ params }: Props) {
  const { locale } = await params;

  if (!isLokaliti(locale)) {
    notFound();
  }

  // Dayakan penjanaan statik per-laluan / Enable static generation per route
  setRequestLocale(locale);

  const t = await getTranslations();
  const lokaliBerlainan = locale === "ms" ? "en" : "ms";

  return (
    <main>
      <h1>{t("rangka.nama")}</h1>
      <p>{t("laman.pengenalan")}</p>
      <nav aria-label={t("bahasa.tukar")}>
        <Link href="/" locale={lokaliBerlainan}>
          {t("bahasa.tukar")}
        </Link>
      </nav>
    </main>
  );
}
