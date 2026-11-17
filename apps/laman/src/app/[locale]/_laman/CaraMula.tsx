import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import r from "../rangka.module.css";

export default async function CaraMula() {
  const t = await getTranslations("laman.mula");

  // Teks dengan "<nama>" dibaca mentah supaya tidak ditafsir sebagai teg.
  // Text containing "<nama>" is read raw so it is not parsed as a tag.
  const mentah = (kunci: string): string => String(t.raw(kunci));
  const kod = (bahagian: ReactNode) => <code className={r.kod}>{bahagian}</code>;

  return (
    <section className={r.bahagian} aria-labelledby="tajuk-mula">
      <h2 id="tajuk-mula" className={r.tajukBahagian}>
        {t("tajuk")}
      </h2>
      <ol className={r.langkah}>
        <li>{t.rich("langkah1", { kod, perintah: mentah("perintah"), laluan: mentah("laluan") })}</li>
        <li>{t.rich("langkah2", { kod, spec: mentah("spec") })}</li>
        <li>{t("langkah3")}</li>
      </ol>
    </section>
  );
}
