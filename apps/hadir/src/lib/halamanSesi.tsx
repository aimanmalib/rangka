import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import { kelasPautan, PanelTiadaAkses, PanelTidakTersedia } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";

export interface Props {
  params: Promise<{ locale: string; slug: string; id: string }>;
}

export interface ParamPanggil {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
}

type KonteksOk = Extract<KonteksOrg, { jenis: "ok" }>;

/** Either a finished element to render (`papar`, possibly null) or the context and the successful service result. */
export type HalamanSesi<R> =
  | { papar: ReactNode }
  | { konteks: KonteksOk; locale: string; slug: string; id: string; hasil: R };

/**
 * The shared start of the pages of one sesi: locale, membership, one service call, then the refusal panel for a role
 * without permission and the "not available" panel for an unknown, other-organisation or closed sesi.
 */
export async function muatHalamanSesi<R extends { ok: boolean }>(
  { params }: Props,
  ruang: "hadir.paparan" | "hadir.kehadiran",
  panggil: (db: Db, p: ParamPanggil) => Promise<R>,
): Promise<HalamanSesi<Extract<R, { ok: true }>>> {
  const { locale, slug, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return { papar: null };

  const t = await getTranslations(ruang);
  const db = await dapatDb();
  let hasil: R;
  try {
    hasil = await panggil(db, {
      organisasiId: konteks.organisasi.id,
      aktorId: konteks.pengguna.id,
      sesiId: id,
      sekarang: Date.now(),
    });
  } catch (e) {
    if (!(e instanceof RalatAkses)) throw e;
    // No title, no names, no counts, no kod: the refusal panel holds nothing of the sesi.
    const tIzin = await getTranslations("hadir.tiadaIzin");
    return {
      papar: (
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
      ),
    };
  }
  if (!hasil.ok) {
    return {
      papar: (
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
      ),
    };
  }
  return { konteks, locale, slug, id, hasil: hasil as Extract<R, { ok: true }> };
}
