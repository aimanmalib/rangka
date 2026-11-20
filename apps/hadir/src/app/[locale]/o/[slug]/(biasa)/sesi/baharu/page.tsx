import a from "@rangka/aplikasi/kulit.module.css";
import { peranan } from "@rangka/teras";
import { GarisUkur, kelasPautan, PanelTiadaAkses } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran } from "@/domain/izin";
import { labelJenis } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import BorangSesi from "@/komponen/BorangSesi";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { senaraiAhli } from "@/servis/ahli";
import { bacaTetapanHadir } from "@/servis/tetapan";
import { bukaSesiTindakan } from "./tindakan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/**
 * Open a sesi (R2, R5, R10). Staf and pentadbir only: the page, `senaraiAhli` and `bukaSesi` all enforce it. Types, default
 * length and default roles come from the organisation's Hadir settings.
 */
export default async function BukaSesi({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;

  // Hiding is not enforcement (`bukaSesi` and `senaraiAhli` refuse too), but a role with no right sees no form and no member list.
  if (!kebenaran(konteks.peranan).bukaSesi) {
    const tIzin = await getTranslations("hadir.tiadaIzin");
    return (
      <PanelTiadaAkses
        garis={tIzin("garis")}
        tajuk={tIzin("tajuk")}
        teks={tIzin("teks")}
        pautan={
          <Link href={`/o/${slug}`} className={kelasPautan}>
            {tIzin("pulang")}
          </Link>
        }
      />
    );
  }

  const t = await getTranslations("hadir.buka");
  const db = await dapatDb();
  const [tetapan, ahli] = await Promise.all([
    bacaTetapanHadir(db, konteks.organisasi.id),
    senaraiAhli(db, { organisasiId: konteks.organisasi.id, aktorId: konteks.pengguna.id }),
  ]);

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{t("tajuk")}</h1>
      <BorangSesi
        slug={slug}
        jenis={tetapan.jenisSesi.map((j) => ({
          kunci: j.kunci,
          label: labelJenis(tetapan.jenisSesi, j.kunci, locale),
        }))}
        panjangAwal={tetapan.panjangSesiMinit}
        peranAwal={tetapan.peranJangkaan}
        semuaPeranan={peranan}
        ahli={ahli}
        simpan={bukaSesiTindakan}
      />
    </main>
  );
}
