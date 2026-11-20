import a from "@rangka/aplikasi/kulit.module.css";
import { RalatAkses } from "@rangka/teras/pelayan";
import { GarisUkur, PanelTiadaAkses } from "@rangka/ui/kerangka";
import { KeadaanKosong } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran } from "@/domain/izin";
import { bentukSaya, jumlahJikaDipotong } from "@/domain/saya";
import { routing } from "@/i18n/routing";
import SenaraiSaya from "@/komponen/SenaraiSaya";
import s from "@/komponen/senaraiSaya.module.css";
import { tetapanSenarai } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { kehadiranSaya } from "@/servis/kehadiran";
import { bacaTetapanHadir } from "@/servis/tetapan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/**
 * "My attendance" (R10): the signed-in member's own kehadiran and the closed sesi they were expected in and missed, with
 * a short summary. Every role may open it. It shows no name of anybody else; the title links to the attendance page only
 * for a role that may open that page (staf, pentadbir).
 */
export default async function KehadiranSaya({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;

  const t = await getTranslations("hadir.saya");
  const tNav = await getTranslations("hadir.nav");
  const { organisasi, pengguna, peranan } = konteks;
  const db = await dapatDb();

  let hasil: Awaited<ReturnType<typeof kehadiranSaya>>;
  try {
    hasil = await kehadiranSaya(db, {
      organisasiId: organisasi.id,
      aktorId: pengguna.id,
      sekarang: Date.now(),
      had: tetapanSenarai.hadSaya,
    });
  } catch (e) {
    if (!(e instanceof RalatAkses)) throw e;
    const tIzin = await getTranslations("hadir.tiadaIzin");
    return <PanelTiadaAkses garis={tIzin("garis")} tajuk={tIzin("tajuk")} teks={tIzin("teks")} />;
  }

  const tetapan = await bacaTetapanHadir(db, organisasi.id);
  const pilihan = {
    locale,
    zonMasa: konteks.tetapan.zonMasa,
    jenisSesi: tetapan.jenisSesi,
    slugPautan: kebenaran(peranan).lihatSenarai ? slug : null,
  };
  const baris = hasil.baris.map((r) => bentukSaya(r, pilihan));
  const semua = jumlahJikaDipotong(baris.length, hasil.jumlah);
  const { jumlah } = hasil;

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{tNav("saya")}</h1>
      {baris.length === 0 ? (
        <KeadaanKosong tajuk={t("kosong.tajuk")} teks={t("kosong.teks")} />
      ) : (
        <>
          <ul className={s.ringkasan} aria-label={t("labelRingkasan")} data-ringkasan>
            {(
              [
                ["hadir", s.blokHadir],
                ["lewat", s.blokLewat],
                ["tidakHadir", s.blokTidakHadir],
              ] as const
            ).map(([kunci, kelas]) => (
              <li key={kunci} className={kelas} data-jumlah={kunci} data-n={jumlah[kunci]}>
                <span className={s.angkaBesar} data-angka>
                  {jumlah[kunci]}
                </span>
                <span className={s.kata} data-kata>
                  {t(`jumlah.${kunci}`)}
                </span>
              </li>
            ))}
          </ul>
          {semua !== null && (
            <p className={s.bantuan} data-dipotong>
              {t("dipotong", { bil: baris.length, jumlah: semua })}
            </p>
          )}
          <SenaraiSaya baris={baris} label={t("labelSenarai")} />
        </>
      )}
    </main>
  );
}
