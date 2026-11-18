"use client";

// Shared bottom/left navigation. The app passes its i18n namespace (`ruang`, with keys `label` and one per item),
// its Pautan and the locale list. The current path is made locale-free here, as TogolBahasaApp does.

import { type KomponenPautan, type LencanaNav, type NamaIkon, NavRangka, navAktif } from "@rangka/ui/kerangka";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { laluanTanpaLokaliti } from "./laluan";

export interface ItemNavApp {
  kunci: string;
  laluan: string;
  ikon: NamaIkon;
}

interface Props {
  /** i18n namespace, e.g. "tempah.tab". */
  ruang: string;
  Pautan: KomponenPautan;
  locales: readonly string[];
  slug: string;
  /** Already filtered by the user's permissions. */
  item: ItemNavApp[];
  /** Count pills by item key, already translated by the layout. */
  lencana?: Readonly<Record<string, LencanaNav>>;
}

export function NavRangkaApp({ ruang, Pautan, locales, slug, item, lencana = {} }: Props) {
  const t = useTranslations(ruang);
  const pathname = laluanTanpaLokaliti(usePathname(), locales);
  const asas = `/o/${encodeURIComponent(slug)}`;

  return (
    <NavRangka
      label={t("label")}
      Pautan={Pautan}
      item={item.map((i) => ({
        kunci: i.kunci,
        href: `${asas}${i.laluan}`,
        label: t(i.kunci),
        ikon: i.ikon,
        semasa: navAktif(pathname, asas, i.laluan),
        lencana: lencana[i.kunci],
      }))}
    />
  );
}
