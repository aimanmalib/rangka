import peratus from "@rangka/aplikasi/xray/peratus.json" with { type: "json" };
import { useFormatter, useTranslations } from "next-intl";
import angka from "@/lib/angka.json" with { type: "json" };
import j from "../juri.module.css";

const SOALAN = ["benar", "guna", "kiro", "xray"] as const;

// Soalan lazim: <details>/<summary>, tanpa skrip. Nombor dalam jawapan ialah ruang letak ICU, nilainya dari angka.json
// dan peratus.json (fail yang sama dengan Resit); tiada nombor ditaip dalam fail mesej.
// FAQ: <details>/<summary>, no script. The numbers in the answers are ICU placeholders filled from angka.json and
// peratus.json (the same files Resit reads); no number is typed in the message files.
export default function Soalan() {
  const t = useTranslations("laman.juri");
  const format = useFormatter();
  const nilai = {
    sesiLog: format.number(angka.sesiLog),
    tempah: format.number(peratus.tempah.peratusRangka),
    hadir: format.number(peratus.hadir.peratusRangka),
  };

  return (
    <>
      <h3 id="tajuk-soalan" className={j.tajukKecil}>
        {t("soalanTajuk")}
      </h3>
      <div className={j.soalanSenarai}>
        {SOALAN.map((kunci) => (
          <details key={kunci} className={j.soalan} data-soalan={kunci}>
            <summary className={j.soalanTanya}>{t(`soalan.${kunci}.tanya`)}</summary>
            <p className={j.soalanJawab}>{t(`soalan.${kunci}.jawab`, nilai)}</p>
          </details>
        ))}
      </div>
    </>
  );
}
