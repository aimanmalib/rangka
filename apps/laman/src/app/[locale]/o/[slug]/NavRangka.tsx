"use client";

// NavRangka.tsx — skeleton navigation: bottom bar on phone, left rail on desktop.
// Items arrive already filtered by the user's role (layout.tsx, from konfig.json).

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { NamaIkon } from "@/lib/konfigLaman";
import { navAktif } from "@/lib/navAktif";
import Ikon from "./Ikon";
import s from "./nav.module.css";

export interface ItemNav {
  kunci: string;
  laluan: string;
  ikon: NamaIkon;
}

interface Props {
  slug: string;
  item: ItemNav[];
}

export default function NavRangka({ slug, item }: Props) {
  const t = useTranslations("navigasi");
  const pathname = usePathname();
  const asas = `/o/${slug}`;

  return (
    <nav aria-label={t("utama")} className={s.nav}>
      <ul className={s.senarai}>
        {item.map((i) => {
          const semasa = navAktif(pathname, asas, i.laluan);
          return (
            <li key={i.kunci} className={s.butir}>
              <Link
                href={`${asas}${i.laluan}`}
                className={s.pautan}
                aria-current={semasa ? "page" : undefined}
                data-aktif={semasa ? "ya" : undefined}
              >
                <Ikon nama={i.ikon} className={s.ikon} />
                <span className={s.label}>{t(i.kunci)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
