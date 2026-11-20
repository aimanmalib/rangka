"use client";

// "Close sesi" on the projector page (R2, R9): two steps, so a stray tap does not end the lesson. The first press asks,
// the second closes through the server action; the page then polls at once and shows the closed state. Texts from messages.

import { Butang } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { HasilTutupPaparan } from "@/app/[locale]/o/[slug]/(penuh)/sesi/[id]/paparan/tindakan";
import s from "./papan.module.css";

interface Props {
  slug: string;
  sesiId: string;
  tutup: (slug: string, locale: string, sesiId: string) => Promise<HasilTutupPaparan>;
  /** Called after a successful close. */
  selepas: () => void;
}

type Langkah = "rehat" | "sahkan" | "sedang";

export default function TutupSesi({ slug, sesiId, tutup, selepas }: Props) {
  const t = useTranslations("hadir.paparan");
  const locale = useLocale();
  const [langkah, setLangkah] = useState<Langkah>("rehat");
  const [gagal, setGagal] = useState(false);

  async function sahkan() {
    setLangkah("sedang");
    setGagal(false);
    let berjaya = false;
    try {
      berjaya = (await tutup(slug, locale, sesiId)).ok;
    } catch {
      berjaya = false;
    }
    if (berjaya) {
      selepas();
      return; // the control disappears when the page shows the closed state
    }
    setGagal(true);
    setLangkah("rehat");
  }

  return (
    <div className={s.tutup} data-tutup>
      {langkah === "rehat" ? (
        <Butang jenis="kedua" onClick={() => setLangkah("sahkan")}>
          {t("tutup")}
        </Butang>
      ) : (
        <fieldset className={s.sahkan}>
          <legend className={s.soal}>{t("tutupSoal")}</legend>
          <div className={s.aksi}>
            <Butang
              jenis="bahaya"
              sedang={langkah === "sedang"}
              labelSedang={t("tutupSedang")}
              onClick={sahkan}
              autoFocus
            >
              {t("tutupSahkan")}
            </Butang>
            <Butang jenis="kedua" disabled={langkah === "sedang"} onClick={() => setLangkah("rehat")}>
              {t("tutupBatal")}
            </Butang>
          </div>
        </fieldset>
      )}
      <div role="alert">{gagal && <p className={s.ralat}>{t("tutupGagal")}</p>}</div>
    </div>
  );
}
