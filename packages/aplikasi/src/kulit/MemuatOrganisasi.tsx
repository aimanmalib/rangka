// Shown inside the shell's content column while a page under /o/<slug> loads (an app's loading.tsx re-exports it).
// Text: `keadaan.memuat` of the app's messages.

import { Memuat } from "@rangka/ui/komponen";
import { useTranslations } from "next-intl";
import s from "./kulit.module.css";

export default function MemuatOrganisasi() {
  const t = useTranslations("keadaan");

  return (
    <div className={s.bahagian}>
      <Memuat label={t("memuat")} />
    </div>
  );
}
