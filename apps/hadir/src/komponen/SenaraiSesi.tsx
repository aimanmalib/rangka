// The rows of the sesi list (R2, R5, R7, R10): title, type, local start, state as text, and for staf and pentadbir the count
// "x of y" with extras apart. With `slug`, the title of a row links to a page of that sesi, chosen per row (`b.pautan`):
// - "paparan": the projector page of a sesi that is open or not yet started, only where the role may show its kod.
// - "daftar": the check-in page of a sesi that is open and has started.
// Server component, all text from messages. `data-lajur` names each cell for the browser checks.

import { getTranslations } from "next-intl/server";
import { type BarisPaparan, kunciTeksKeadaan, laluanBaris } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import s from "./senaraiSesi.module.css";

interface Props {
  baris: readonly BarisPaparan[];
  /** aria-label of the list. */
  label: string;
  /** Organisation slug: set it to link rows. */
  slug?: string;
}

export default async function SenaraiSesi({ baris, label, slug }: Props) {
  const t = await getTranslations("hadir.senarai");
  const tMesej = await getTranslations();

  return (
    <ul className={s.senarai} aria-label={label}>
      {baris.map((b) => {
        const href = slug !== undefined ? laluanBaris(b, slug, b.pautan) : null;
        return (
          <li key={b.id} className={s.baris}>
            <div className={s.kepala}>
              <h2 className={s.tajuk} data-lajur="tajuk">
                {href !== null ? (
                  <Link
                    href={href}
                    className={s.pautanTajuk}
                    aria-label={`${b.tajuk}, ${t(b.pautan === "daftar" ? "daftar" : "paparan")}`}
                  >
                    {b.tajuk}
                  </Link>
                ) : (
                  b.tajuk
                )}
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
        );
      })}
    </ul>
  );
}
