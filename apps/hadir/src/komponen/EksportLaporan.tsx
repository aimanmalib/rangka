// CSV download area under the attendance report (R13, R14). Server component, no state. A period with sesi gets three
// plain links to the file (a plain `<a download>`: the answer is a file, so no router and no prefetch). An empty period
// gets the same three controls as disabled TEXT (`aria-disabled`, no `href`) and the reason. The look is the shared
// report stylesheet; only the title class comes from the page.

import type { JenisTempoh } from "@rangka/teras";
import { TeksTersembunyi } from "@rangka/ui/komponen";
import j from "@rangka/ui/komponen/jadualLaporan.module.css";
import { getTranslations } from "next-intl/server";
import { jenisBaris, pautanCsvHadir } from "@/domain/laporanCsv";

interface Props {
  locale: string;
  slug: string;
  jenis: JenisTempoh;
  tarikh: string;
  /** The period as the page shows it, named in the hidden text of each link. */
  teksTempoh: string;
  /** The period has at least one sesi. */
  ada: boolean;
  kelasSubtajuk?: string;
}

export async function EksportLaporan({ locale, slug, jenis, tarikh, teksTempoh, ada, kelasSubtajuk }: Props) {
  const t = await getTranslations({ locale, namespace: "hadir.laporan.csv" });
  return (
    <section className={j.eksport} aria-labelledby="laporan-eksport" data-eksport={ada ? "aktif" : "mati"}>
      <h2 id="laporan-eksport" className={kelasSubtajuk}>
        {t("tajuk")}
      </h2>
      <div className={j.kumpulanMuat}>
        {jenisBaris.map((baris) =>
          ada ? (
            <a
              key={baris}
              href={pautanCsvHadir(locale, slug, jenis, tarikh, baris)}
              download
              className={j.muatTurun}
              data-csv={baris}
            >
              {t(`butang.${baris}`)}
              <TeksTersembunyi> {t("tempohTersembunyi", { tempoh: teksTempoh })}</TeksTersembunyi>
            </a>
          ) : (
            <span key={baris} aria-disabled="true" className={j.muatTurun} data-csv={baris}>
              {t(`butang.${baris}`)}
            </span>
          ),
        )}
      </div>
      <p className={j.nota}>{ada ? t("nota") : t("kosongSebab")}</p>
    </section>
  );
}
