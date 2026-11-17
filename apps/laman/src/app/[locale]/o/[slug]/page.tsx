// apps/laman/src/app/[locale]/o/[slug]/page.tsx
// Organisation dashboard — server component. Shell comes from ./layout.tsx.

import { isLokaliti } from "@rangka/teras";
import { senaraiAudit } from "@rangka/teras/pelayan";
import { GarisUkur } from "@rangka/ui/kerangka";
import { KeadaanKosong } from "@rangka/ui/komponen";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { waktuHariIni } from "@/lib/hariIni";
import { konfigLaman } from "@/lib/konfigLaman";
import { muatKonteksOrg } from "@/lib/konteksOrg";
import { dapatDb } from "@/lib/pelayan";
import s from "./papan.module.css";
import SenaraiAudit from "./tetapan/SenaraiAudit";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function PapanPemuka({ params }: Props) {
  const { locale, slug } = await params;

  if (!isLokaliti(locale)) notFound();
  setRequestLocale(locale);

  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis === "belum-masuk") {
    redirect(`/${locale}/masuk?ke=${encodeURIComponent(`/${locale}/o/${slug}`)}`);
  }
  if (konteks.jenis === "tiada-org") notFound();
  // Bukan ahli: layout.tsx memaparkan panel penolakan / non-member: layout.tsx shows the refusal panel
  if (konteks.jenis !== "ok") return null;

  const { pengguna, organisasi, peranan, tetapan } = konteks;
  const t = await getTranslations({ locale });

  const { hari, slot } = waktuHariIni(tetapan.waktuOperasi, tetapan.zonMasa);
  const subtajuk = tetapan.subtajuk[locale];

  const adaTetapan = peranan === "pentadbir";
  const auditBaris = adaTetapan ? await senaraiAudit(await dapatDb(), organisasi.id, konfigLaman.papan.hadAudit) : [];

  return (
    <main className={s.halaman}>
      <GarisUkur label={t("papan.garis")} />

      <h1 className={s.tajukOrg}>{tetapan.tajuk[locale]}</h1>
      {subtajuk !== "" && <p className={s.subtajuk}>{subtajuk}</p>}
      <p className={s.masukSebagai}>
        {t("papan.masukSebagai", { nama: pengguna.name, peranan: t(`peranan.${peranan}`) })}
      </p>

      <div className={s.grid}>
        <section className={s.panel} aria-labelledby="tajuk-hari-ini">
          <h2 id="tajuk-hari-ini" className={s.tajukPanel}>
            {t("papan.hariIni")}
          </h2>
          <p className={s.hari}>{t(`tetapan.hari.${hari}`)}</p>
          <p className={s.waktu}>
            {slot === null ? t("papan.tutupHariIni") : t("papan.buka", { dari: slot.buka, hingga: slot.tutup })}
          </p>
        </section>

        <section className={s.panel} aria-labelledby="tajuk-aplikasi">
          <h2 id="tajuk-aplikasi" className={s.tajukPanel}>
            {t("papan.aplikasi")}
          </h2>
          <KeadaanKosong tajuk={t("papan.aplikasiKosongTajuk")} teks={t("papan.aplikasiKosong")} ikon="rumah" />
        </section>

        {adaTetapan && (
          <div className={s.lajurAudit}>
            <SenaraiAudit
              baris={auditBaris}
              locale={locale}
              zonMasa={tetapan.zonMasa}
              tajuk={t("papan.perubahan")}
              kosong={t("papan.perubahanKosong")}
            />
            <Link href={`/o/${slug}/tetapan`} className={s.pautan}>
              {t("papan.keTetapan")}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
