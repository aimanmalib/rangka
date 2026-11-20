// The rows of "my attendance" (R10): sesi title, type, local start, status as text, the local time of the check-in and,
// for a mark made by hand, a flag without any name. The title links to the attendance page only where the row carries
// `pautan` (a role that may open it). The check-in date is one unbreakable `<time>`; the manual flag goes under it when
// the cell is too narrow for both. Server component, all text from messages. `data-lajur` names each cell for the
// browser checks. The summary above the list (three tinted number blocks) is rendered by the page.

import { getTranslations } from "next-intl/server";
import type { BarisSayaPaparan } from "@/domain/saya";
import { Link } from "@/i18n/navigation";
import s from "./senaraiSaya.module.css";

interface Props {
  baris: readonly BarisSayaPaparan[];
  /** aria-label of the list. */
  label: string;
}

export default async function SenaraiSaya({ baris, label }: Props) {
  const t = await getTranslations("hadir.saya");
  const tMesej = await getTranslations();

  return (
    <ul className={s.senarai} aria-label={label}>
      {baris.map((b) => (
        <li key={b.id} className={s.baris} data-baris={b.id} data-status={b.status}>
          <div className={s.kepala}>
            <span className={s.nama} data-lajur="nama">
              {b.pautan === null ? (
                b.tajuk
              ) : (
                <Link href={b.pautan} className={s.pautan}>
                  {b.tajuk}
                </Link>
              )}
            </span>
            <span className={`${s.lencana} ${s[b.status]}`} data-lajur="status">
              {b.status === "tidakHadir" ? tMesej("hadir.kehadiran.tidakHadir") : tMesej(`status.hadir.${b.status}`)}
            </span>
          </div>
          <p className={s.meta}>
            <span className={s.jenis} data-lajur="jenis">
              {b.jenis}
            </span>
            <span className={s.angka} data-lajur="mula">
              <span className={s.label}>{t("mulaLabel")}</span>
              {b.mula}
            </span>
          </p>
          <p className={s.masa}>
            {b.masa !== null && b.masaIso !== null && (
              <span className={s.angka} data-lajur="masa">
                <span className={s.label}>{t("masaLabel")}</span>
                <time dateTime={b.masaIso}>{b.masa}</time>
              </span>
            )}
            {b.manual && (
              <span className={s.manual} data-lajur="manual">
                {t("manual")}
              </span>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
