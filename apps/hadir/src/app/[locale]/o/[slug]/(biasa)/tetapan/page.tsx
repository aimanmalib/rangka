// Hadir settings screen (R12, R3). Pentadbir only: `bacaTetapanHadirUntukSkrin` throws `RalatAkses` for anyone else
// before it reads a setting, so the refusal panel holds no form and no value. The note that a change applies to new
// sesi only is plain text above the form, not a colour.

import a from "@rangka/aplikasi/kulit.module.css";
import { peranan } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import { GarisUkur, kelasPautan, PanelTiadaAkses } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import BorangTetapanHadir from "@/komponen/BorangTetapanHadir";
import s from "@/komponen/borangTetapanHadir.module.css";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { bacaTetapanHadirUntukSkrin, type TetapanUntukSkrin } from "@/servis/tetapanBorang";
import { simpanTetapanTindakan } from "./tindakan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function TetapanHadirSkrin({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;

  const t = await getTranslations("hadir.tetapan");
  let skrin: TetapanUntukSkrin;
  try {
    skrin = await bacaTetapanHadirUntukSkrin(await dapatDb(), {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
    });
  } catch (e) {
    if (!(e instanceof RalatAkses)) throw e;
    return (
      <PanelTiadaAkses
        garis={t("garis")}
        tajuk={t("tiadaAkses.tajuk")}
        teks={t("tiadaAkses.teks")}
        pautan={
          <Link href={`/o/${slug}`} className={kelasPautan}>
            {t("tiadaAkses.pulang")}
          </Link>
        }
      />
    );
  }

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{t("tajuk")}</h1>
      <p className={s.nota} data-nota-tetapan>
        {t("nota")}
      </p>
      <BorangTetapanHadir
        slug={slug}
        tetapan={skrin.tetapan}
        julat={skrin.julat}
        had={skrin.hadBorang}
        semuaPeranan={peranan}
        simpan={simpanTetapanTindakan}
      />
    </main>
  );
}
