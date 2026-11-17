"use client";

import { type NamaIkon, NavRangka } from "@rangka/ui/kerangka";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { navAktif } from "@/lib/navAktif";
import Pautan from "./Pautan";

export interface ItemNav {
  kunci: string;
  laluan: string;
  ikon: NamaIkon;
}

interface Props {
  slug: string;
  item: ItemNav[];
}

// Items arrive already filtered by the user's role (layout.tsx, from konfig.json).
export default function NavRangkaLaman({ slug, item }: Props) {
  const t = useTranslations("navigasi");
  const pathname = usePathname();
  const asas = `/o/${slug}`;

  return (
    <NavRangka
      label={t("utama")}
      Pautan={Pautan}
      item={item.map((i) => ({
        kunci: i.kunci,
        href: `${asas}${i.laluan}`,
        label: t(i.kunci),
        ikon: i.ikon,
        semasa: navAktif(pathname, asas, i.laluan),
      }))}
    />
  );
}
