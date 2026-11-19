"use client";

// Error boundary for every page under /o/<slug> (an app's error.tsx re-exports it). Never shows error.message or a
// stack: they may hold internals. Only the digest (a hash made by Next.js) is shown as a reference.
// Texts: the app's `keadaan` namespace (ralatTajuk, ralatTeks, cubaLagi, rujukan).

import { Butang, KeadaanRalat } from "@rangka/ui/komponen";
import { useTranslations } from "next-intl";
import s from "./kulit.module.css";

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RalatOrganisasi({ error, reset }: Props) {
  const t = useTranslations("keadaan");

  return (
    <div className={s.bahagian}>
      <KeadaanRalat
        tajuk={t("ralatTajuk")}
        teks={t("ralatTeks")}
        tindakan={
          <>
            <Butang onClick={() => reset()}>{t("cubaLagi")}</Butang>
            {error.digest !== undefined && <small>{t("rujukan", { kod: error.digest })}</small>}
          </>
        }
      />
    </div>
  );
}
