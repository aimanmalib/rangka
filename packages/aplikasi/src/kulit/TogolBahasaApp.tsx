"use client";

// TogolBahasaApp.tsx: togol BM/EN dikongsi. Aplikasi memberi Pautan dan senarai lokaliti; komponen ini hanya
// mencari laluan tanpa awalan lokaliti supaya halaman yang sama dibuka dalam bahasa lain.
// Shared BM/EN toggle. The app passes its Pautan and the locale list; this component only works out the
// path without the locale prefix so the same page opens in the other language.

import { type KomponenPautan, TogolBahasa } from "@rangka/ui/kerangka";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { laluanTanpaLokaliti } from "./laluan";

interface Props {
  Pautan: KomponenPautan;
  locales: readonly string[];
}

export function TogolBahasaApp({ Pautan, locales }: Props) {
  const semasa = useLocale();
  const laluan = laluanTanpaLokaliti(usePathname(), locales);
  const t = useTranslations("aplikasi");

  return (
    <TogolBahasa
      label={t("bahasa")}
      Pautan={Pautan}
      pilihan={locales.map((l) => ({
        locale: l,
        href: laluan,
        label: t(`lokaliti.${l}`),
        semasa: l === semasa,
      }))}
    />
  );
}
