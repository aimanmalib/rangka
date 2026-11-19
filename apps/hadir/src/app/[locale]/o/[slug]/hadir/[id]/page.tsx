import a from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur, kelasPautan, PanelTidakTersedia } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { formatPada } from "@/domain/borangKod";
import { formatMula, labelJenis } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import BorangKod from "@/komponen/BorangKod";
import { tetapanDaftar } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { muatDaftar } from "@/servis/daftarMuat";
import { bacaTetapanHadir } from "@/servis/tetapan";
import { daftarTindakan } from "./tindakan";

interface Props {
  params: Promise<{ locale: string; slug: string; id: string }>;
}

/**
 * Check-in page of one sesi (R7, R8, R14), the target of the projector QR: `/o/<slug>/hadir/<id>`, no query, no kod.
 * An unknown id, another organisation's sesi and a closed sesi show ONE "not available" panel with the same words, so
 * nothing tells them apart. An open sesi that has not started yet shows the form (the action answers `belumMula`).
 * A person who is already marked sees that result at once, with the original time, and no form. P9 checks
 * membership only; the layout has already sent a signed-out visitor to sign-in and refused a non-member.
 */
export default async function DaftarHalaman({ params }: Props) {
  const { locale, slug, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi, pengguna } = konteks;

  const t = await getTranslations("hadir.daftar");
  const db = await dapatDb();
  const muat = await muatDaftar(db, {
    organisasiId: organisasi.id,
    aktorId: pengguna.id,
    sesiId: id,
    sekarang: Date.now(),
  });
  if (muat.jenis === "tidakTersedia") {
    return (
      <PanelTidakTersedia
        garis={t("garis")}
        tajuk={t("tidakTersedia.tajuk")}
        teks={t("tidakTersedia.teks")}
        pautan={
          <Link href={`/o/${slug}`} className={kelasPautan}>
            {t("tidakTersedia.pautan")}
          </Link>
        }
      />
    );
  }

  const { sesi, sudahPada } = muat;
  const tetapan = await bacaTetapanHadir(db, organisasi.id);
  const zon = konteks.tetapan.zonMasa;

  return (
    <main className={a.lajur}>
      <title>{`${sesi.tajuk} · ${t("tajuk")}`}</title>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{sesi.tajuk}</h1>
      <p>
        {labelJenis(tetapan.jenisSesi, sesi.jenis, locale)} · {formatMula(sesi.mula, locale, zon)}
      </p>
      <BorangKod
        slug={slug}
        sesiId={sesi.id}
        panjangKod={sesi.panjangKod}
        awal={sudahPada === null ? null : { jenis: "sudahHadir", pada: formatPada(sudahPada, locale, zon) }}
        segarMs={tetapanDaftar.segarKunciMs}
        hantar={daftarTindakan}
      />
    </main>
  );
}
