"use client";

// TogolXRay.tsx: butang togol X-ray untuk bar rangka. Menggerakkan keadaan yang sama dengan kekunci X (stor.ts).
// Nama boleh akses = label yang kelihatan; di bawah 480 px hanya ikon kelihatan (label kekal untuk pembaca skrin).
// The X-ray toggle button for the skeleton bar. Drives the same state as the X key (stor.ts).
// Accessible name = the visible label; under 480 px only the icon shows (the label stays for screen readers).

import { Ikon } from "@rangka/ui/kerangka";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { bacaHidup, langgan, togolHidup } from "./stor";
import s from "./xray.module.css";

interface PropsButang {
  hidup: boolean;
  label: string;
  onTogol: () => void;
}

/** Butang tanpa keadaan: boleh diuji dengan `hidup` tetap. / The stateless button: testable with a fixed `hidup`. */
export function ButangTogol({ hidup, label, onTogol }: PropsButang) {
  return (
    <button
      type="button"
      className={s.togol}
      aria-pressed={hidup}
      aria-keyshortcuts="X"
      onClick={onTogol}
      data-ujian="xray-togol"
    >
      <Ikon nama="ukur" />
      <span className={s.teksTogol}>{label}</span>
    </button>
  );
}

export default function TogolXRay() {
  const t = useTranslations("xray");
  const hidup = useSyncExternalStore(langgan, bacaHidup, () => false);
  return <ButangTogol hidup={hidup} label={t("togol")} onTogol={() => togolHidup()} />;
}
