"use client";

import { lokaliti } from "@rangka/teras";
import { TogolBahasa } from "@rangka/ui/kerangka";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import Pautan from "./Pautan";

// next-intl usePathname returns the path without the locale prefix.
export default function TogolBahasaLaman() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("laman");

  const pilihan = lokaliti.map((l) => ({
    locale: l,
    href: pathname,
    label: t(`lokaliti.${l}`),
    semasa: locale === l,
  }));

  return <TogolBahasa label={t("bahasa")} pilihan={pilihan} Pautan={Pautan} />;
}
