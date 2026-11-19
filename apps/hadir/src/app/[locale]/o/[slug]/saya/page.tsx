import a from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur } from "@rangka/ui/kerangka";
import { KeadaanKosong } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { muatKonteksOrg } from "@/lib/pelayan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/** Placeholder body of "my attendance": task 26 replaces it. Queries no attendance now. */
export default async function KehadiranSaya({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: show nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;

  const t = await getTranslations("hadir");

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("saya.garis")} />
      <h1 className={a.tajuk}>{t("nav.saya")}</h1>
      <KeadaanKosong tajuk={t("saya.kosong.tajuk")} teks={t("saya.kosong.teks")} />
    </main>
  );
}
