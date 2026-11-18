/** `jadual-minggu` -> `jadualMinggu` (message key under `skrin.`). */
export function kunciSkrin(skrin: string): string {
  return skrin.replace(/-+([a-z0-9])/g, (_, c: string) => c.toUpperCase()).replace(/-+/g, "");
}

/** Source of the generated server-component page. Only message keys appear in it, never display text. */
export function sumberHalaman(skrin: string, keperluan: readonly string[]): string {
  const kunci = kunciSkrin(skrin);
  const nama = `Skrin${kunci.charAt(0).toUpperCase()}${kunci.slice(1)}`;
  return `// Screen for ${keperluan.join(", ")} (spec rangka)
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import s from "@rangka/aplikasi/kulit.module.css";

export default async function ${nama}({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("skrin.${kunci}");

  return (
    <main className={s.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={s.tajuk}>{t("tajuk")}</h1>
      <p className={s.teks}>{t("keterangan")}</p>
    </main>
  );
}
`;
}
