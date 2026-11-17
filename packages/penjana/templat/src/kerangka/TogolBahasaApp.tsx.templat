"use client";

import { TogolBahasa } from "@rangka/ui/kerangka";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import Pautan from "./Pautan";

// usePathname daripada next-intl memulangkan laluan tanpa awalan lokaliti.
export default function TogolBahasaApp() {
  const semasa = useLocale();
  const laluan = usePathname();
  const t = useTranslations("aplikasi");

  return (
    <TogolBahasa
      label={t("bahasa")}
      Pautan={Pautan}
      pilihan={routing.locales.map((l) => ({
        locale: l,
        href: laluan,
        label: t(`lokaliti.${l}`),
        semasa: l === semasa,
      }))}
    />
  );
}
