// The rows of the sesi list (R2, R5): title, type, local start, state as text, and for staf and pentadbir the count
// "x of y" with extras apart. Server component, all text from messages. No row links anywhere yet: the projector and
// check-in routes (tasks 20 and 21) add their links when they exist. `data-lajur` names each cell for the browser checks.

import { getTranslations } from "next-intl/server";
import { type BarisPaparan, kunciTeksKeadaan } from "@/domain/senarai";
import s from "./senaraiSesi.module.css";

interface Props {
  baris: readonly BarisPaparan[];
  /** aria-label of the list. */
  label: string;
}

export default async function SenaraiSesi({ baris, label }: Props) {
  const t = await getTranslations("hadir.senarai");
  const tMesej = await getTranslations();

  return (
    <ul className={s.senarai} aria-label={label}>
      {baris.map((b) => (
        <li key={b.id} className={s.baris}>
          <div className={s.kepala}>
            <h2 className={s.tajuk} data-lajur="tajuk">
              {b.tajuk}
            </h2>
            <span className={`${s.lencana} ${s[b.keadaan]}`} data-lajur="keadaan">
              {tMesej(kunciTeksKeadaan[b.keadaan])}
            </span>
          </div>
          <p className={s.meta}>
            <span className={s.jenis} data-lajur="jenis">
              {b.jenis}
            </span>
            <span className={s.masa} data-lajur="mula">
              <span className={s.label}>{t("lajur.mula")}</span>
              {b.mula}
            </span>
          </p>
          {b.kiraan !== undefined && (
            <p className={s.kiraan} data-lajur="kiraan">
              <span className={s.xy} data-lajur="kiraan-xy">
                <span className={s.label}>{t("lajur.kiraan")}</span>
                <span className={s.angka}>{t("kiraan", { hadir: b.kiraan.x, dijangka: b.kiraan.y })}</span>
              </span>
              {b.kiraan.tambahan > 0 && (
                <span className={`${s.tambahan} ${s.angka}`} data-lajur="kiraan-tambahan">
                  {t("tambahan", { tambahan: b.kiraan.tambahan })}
                </span>
              )}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
