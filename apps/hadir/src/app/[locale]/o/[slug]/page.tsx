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

/** Placeholder body of the sesi list: task 19 replaces it. Reads nothing but the context. */
export default async function SenaraiSesi({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: show nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;

  const t = await getTranslations("hadir.senarai");
  const pengguna = konteks.peranan === "pengguna";

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{pengguna ? t("tajukPengguna") : t("tajuk")}</h1>
      <KeadaanKosong
        tajuk={pengguna ? t("kosong.tajukPengguna") : t("kosong.tajuk")}
        teks={pengguna ? t("kosong.teksPengguna") : t("kosong.teks")}
      />
    </main>
  );
}
