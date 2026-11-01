"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import s from "./bar.module.css";

export default function TogolBahasa() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("laman");

  // next-intl usePathname returns the path without the locale prefix

  return (
    <nav aria-label={t("bahasa")} className={s.togol}>
      <Link href={pathname} locale="ms" className={s.togolLink} aria-current={locale === "ms" ? "page" : undefined}>
        {t("lokaliti.ms")}
      </Link>
      <Link href={pathname} locale="en" className={s.togolLink} aria-current={locale === "en" ? "page" : undefined}>
        {t("lokaliti.en")}
      </Link>
    </nav>
  );
}
