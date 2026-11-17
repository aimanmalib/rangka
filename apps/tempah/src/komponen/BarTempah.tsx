"use client";

import { Butang, Input, Medan } from "@rangka/ui/komponen";
import { useTranslations } from "next-intl";
import { type RefObject, useId } from "react";
import s from "./barTempah.module.css";

interface Props {
  /** The selected range as the grid labels it; `null` when nothing is selected (no form). */
  julat: { sumber: string; masaMula: string; masaTamat: string } | null;
  tajuk: string;
  /** From config, so the input and the server agree. */
  panjangTajukMaks: number;
  sedang: boolean;
  /** The selection holds a slot that is taken now: confirming would only fail again. */
  konflik: boolean;
  /** Result message (notice or error) shown above the form, in a live region. */
  mesej: { jenis: "ok" | "ralat"; teks: string } | null;
  /** Ref to the sticky wrapper, so the grid can scroll a cell clear of the bar. */
  rujukan?: RefObject<HTMLDivElement | null>;
  onTajuk: (nilai: string) => void;
  onSahkan: () => void;
  onKosongkan: () => void;
}

/**
 * The one action of the grid, fixed to the bottom of the viewport while it is on screen (above the phone navigation,
 * inside the content column on wide screens). It is also the live region: a result stays readable after the selection
 * is cleared. With no selection and no message it renders nothing visible.
 */
export default function BarTempah(p: Props) {
  const t = useTranslations("tempah.pilih");
  const idRingkas = useId();
  const idTajuk = useId();
  const ringkas =
    p.julat === null
      ? ""
      : t.rich("ringkas", {
          sumber: p.julat.sumber,
          mula: p.julat.masaMula,
          tamat: p.julat.masaTamat,
          masa: (bahagian) => <span className={s.masa}>{bahagian}</span>,
        });

  return (
    <div ref={p.rujukan} className={p.julat !== null || p.mesej !== null ? `${s.lekat} ${s.panel}` : s.lekat}>
      <div aria-live="polite" className={s.siaran}>
        {p.mesej !== null && <p className={p.mesej.jenis === "ok" ? s.berjaya : s.ralat}>{p.mesej.teks}</p>}
      </div>
      {p.julat !== null && (
        <form
          className={s.bar}
          aria-label={t("bar")}
          onSubmit={(e) => {
            e.preventDefault();
            if (!p.konflik && !p.sedang) p.onSahkan();
          }}
        >
          <p id={idRingkas} className={s.ringkas}>
            {ringkas}
          </p>
          {p.konflik && p.mesej === null && <p className={s.petunjuk}>{t("konflikPetunjuk")}</p>}
          <Medan id={idTajuk} label={t("tajuk")}>
            {(atribut) => (
              <Input
                {...atribut}
                value={p.tajuk}
                maxLength={p.panjangTajukMaks}
                autoComplete="off"
                onChange={(e) => p.onTajuk(e.target.value)}
              />
            )}
          </Medan>
          <div className={s.aksi}>
            <Butang jenis="kedua" onClick={p.onKosongkan}>
              {t("kosongkan")}
            </Butang>
            <Butang
              type="submit"
              sedang={p.sedang}
              labelSedang={t("sedang")}
              disabled={p.konflik}
              aria-describedby={idRingkas}
            >
              {t("sahkan")}
            </Butang>
          </div>
        </form>
      )}
    </div>
  );
}
