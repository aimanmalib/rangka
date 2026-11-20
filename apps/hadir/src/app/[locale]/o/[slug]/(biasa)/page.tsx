import a from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur } from "@rangka/ui/kerangka";
import { KeadaanKosong } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran } from "@/domain/izin";
import { bentukBaris } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import SenaraiSesi from "@/komponen/SenaraiSesi";
import s from "@/komponen/senaraiSesi.module.css";
import { tetapanSenarai } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { kiraanHadirSesi } from "@/servis/kiraanSenarai";
import { senaraiSesi } from "@/servis/sesiBaca";
import { bacaTetapanHadir } from "@/servis/tetapan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/**
 * The sesi list (R2, R5, R14). `senaraiSesi` sweeps expired sesi itself, so nothing here sweeps again. Staf and pentadbir
 * see every sesi with "x of y"; a pengguna sees only the open sesi to check in to, with no counts and no names.
 */
export default async function SenaraiSesiHalaman({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: show nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;

  const t = await getTranslations("hadir.senarai");
  const { peranan, organisasi, pengguna } = konteks;
  const izin = kebenaran(peranan);
  const semua = izin.lihatSenarai;

  const db = await dapatDb();
  const sekarang = Date.now();
  // The service itself hands a role without `lihatSenarai` only the sesi that are open now.
  const [tetapan, rekod] = await Promise.all([
    bacaTetapanHadir(db, organisasi.id),
    senaraiSesi(db, {
      organisasiId: organisasi.id,
      aktorId: pengguna.id,
      sekarang,
      had: tetapanSenarai.hadSesi,
    }),
  ]);
  const kiraan = semua
    ? await kiraanHadirSesi(db, { organisasiId: organisasi.id, aktorId: pengguna.id, sesiIds: rekod.map((r) => r.id) })
    : new Map();

  const baris = bentukBaris(rekod, {
    peranan,
    penggunaId: pengguna.id,
    jenisSesi: tetapan.jenisSesi,
    locale,
    zonMasa: konteks.tetapan.zonMasa,
    kiraan,
  });

  const pautanBuka = izin.bukaSesi ? (
    <Link href={`/o/${slug}/sesi/baharu`} className={s.pautanUtama}>
      {t("buka")}
    </Link>
  ) : undefined;

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{semua ? t("tajuk") : t("tajukPengguna")}</h1>
      {pautanBuka !== undefined && baris.length > 0 && <div className={s.tindakan}>{pautanBuka}</div>}
      {baris.length === 0 ? (
        <KeadaanKosong
          tajuk={semua ? t("kosong.tajuk") : t("kosong.tajukPengguna")}
          teks={semua ? t("kosong.teks") : t("kosong.teksPengguna")}
          {...(pautanBuka === undefined ? {} : { tindakan: pautanBuka })}
        />
      ) : (
        <SenaraiSesi baris={baris} label={t("labelSenarai")} slug={slug} />
      )}
    </main>
  );
}
