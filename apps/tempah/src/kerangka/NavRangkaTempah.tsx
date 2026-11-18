"use client";

import { type LencanaNav, NavRangka, navAktif } from "@rangka/ui/kerangka";
import { useTranslations } from "next-intl";
import type { ItemNavigasi } from "@/domain/navigasi";
import { usePathname } from "@/i18n/navigation";
import Pautan from "./Pautan";

interface Props {
  slug: string;
  /** Already filtered by the user's permissions (`navigasiUntuk`, layout.tsx). */
  item: Pick<ItemNavigasi, "kunci" | "laluan" | "ikon">[];
  /** Count pills by item key, already translated by the layout. */
  lencana?: Readonly<Record<string, LencanaNav>>;
}

export default function NavRangkaTempah({ slug, item, lencana = {} }: Props) {
  const t = useTranslations("tempah.tab");
  const pathname = usePathname();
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
