// Shown inside the shell's content column while a page under /o/<slug> loads.

import { Memuat } from "@rangka/ui/komponen";
import { useTranslations } from "next-intl";
import s from "./halaman.module.css";

export default function MemuatOrganisasi() {
  const t = useTranslations("keadaan");

  return (
    <div className={s.bahagian}>
      <Memuat label={t("memuat")} />
    </div>
  );
}
