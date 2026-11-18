// One tempahan as a ruled line of a list (R9): sumber, local date and time range, title, and what the screen adds
// (status, rejection reason, booker, the action buttons as `children`). Server component. Used by "my tempahan" and approvals.

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { StatusTempahan } from "@/db/skema";
import s from "./barisTempahan.module.css";
import LencanaStatus from "./LencanaStatus";

interface Props {
  id: string;
  /** Sumber name in the current locale. */
  sumber: string;
  tarikh: string;
  masaMula: string;
  masaTamat: string;
  tajuk: string | null;
  catatan?: string | null;
  penempah?: string;
  /** Shown with its translated label when given. */
  status?: { nilai: StatusTempahan; label: string };
  /** The rejection reason, shown only when there is one. */
  sebabTolak?: string | null;
  children?: ReactNode;
}

/** The id of the sumber heading of a row, for `aria-describedby` on its buttons. */
export function idRingkasBaris(id: string): string {
  return `baris-${id}`;
}

export default async function BarisTempahan(p: Props) {
  const t = await getTranslations("tempah.tindakan");
  return (
    <li className={s.baris}>
      <div className={s.kepala}>
        <h3 id={idRingkasBaris(p.id)} className={s.sumber}>
          {p.sumber}
        </h3>
        {p.status !== undefined && <LencanaStatus status={p.status.nilai} label={p.status.label} />}
      </div>
      <p className={s.masa}>
        {p.tarikh},{" "}
        <span className={s.jam}>
          {p.masaMula}–{p.masaTamat}
        </span>
      </p>
      <p className={p.tajuk === null ? s.tanpaTajuk : s.tajuk}>{p.tajuk ?? t("tanpaTajuk")}</p>
      {p.catatan != null && p.catatan !== "" && <p className={s.kecil}>{t("catatan", { catatan: p.catatan })}</p>}
      {p.penempah !== undefined && <p className={s.kecil}>{t("oleh", { nama: p.penempah })}</p>}
      {p.sebabTolak != null && p.sebabTolak !== "" && (
        <p className={s.sebab}>{t("sebabTolak", { sebab: p.sebabTolak })}</p>
      )}
      {p.children}
    </li>
  );
}
