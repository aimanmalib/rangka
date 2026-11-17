// apps/laman/src/app/[locale]/o/[slug]/loading.tsx
// Shown inside the shell's content column while a page under /o/<slug> loads.

import { Memuat } from "@rangka/ui/komponen";
import { useTranslations } from "next-intl";
import s from "./papan.module.css";

export default function MemuatOrganisasi() {
  const t = useTranslations();

  return (
    <main className={s.halaman}>
      <Memuat label={t("umum.memuat")} />
    </main>
  );
}
