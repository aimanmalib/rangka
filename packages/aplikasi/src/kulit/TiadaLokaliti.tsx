// TiadaLokaliti.tsx: halaman tiada-dijumpai di dalam lokaliti (bar + teks). Pautan aplikasi diberi sebagai prop
// supaya pakej ini tidak mengimport penghala sesuatu aplikasi.
// Not-found page inside a locale (bar + text). The app's link component is a prop, so this package
// does not import any app's router.

import { useTranslations } from "next-intl";
import type { ComponentType, ReactNode } from "react";
import s from "./kulit.module.css";

/** Komponen pautan yang cukup untuk pautan ke laman utama. / A link component good enough for the home link. */
export type PautanUtama = ComponentType<{ href: "/"; className?: string; children?: ReactNode }>;

export function TiadaLokaliti({ Pautan }: { Pautan: PautanUtama }) {
  const t = useTranslations();

  return (
    <>
      <header className={s.bar}>
        <span className={s.nama}>{t("aplikasi.nama")}</span>
      </header>
      <main className={s.lajur}>
        <h1 className={s.tajuk}>{t("tiada.tajuk")}</h1>
        <p className={s.teks}>{t("tiada.penerangan")}</p>
        <Pautan href="/" className={s.pautan}>
          {t("tiada.utama")}
        </Pautan>
      </main>
    </>
  );
}
