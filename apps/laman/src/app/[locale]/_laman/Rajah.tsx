import { GarisUkur } from "@rangka/ui/kerangka";
import { getTranslations } from "next-intl/server";
import r from "../rangka.module.css";

// Pakej dikongsi dari senarai_modul (kunci mesej, nama pakej).
// Shared packages from senarai_modul (message key, package name).
const PAKEJ = [
  { kunci: "teras", nama: "@rangka/teras" },
  { kunci: "ui", nama: "@rangka/ui" },
  { kunci: "aplikasi", nama: "@rangka/aplikasi" },
  { kunci: "penjana", nama: "@rangka/penjana" },
  { kunci: "mcpRangka", nama: "@rangka/mcp-rangka" },
] as const;

const APLIKASI = [
  { kunci: "tempah", garis: "garisTempah" },
  { kunci: "hadir", garis: "garisHadir" },
] as const;

export default async function Rajah() {
  const t = await getTranslations("laman.rajah");

  return (
    <section className={r.bahagian} aria-labelledby="tajuk-rajah">
      <h2 id="tajuk-rajah" className={r.tajukBahagian}>
        {t("tajuk")}
      </h2>
      <p className={r.pengenalan}>{t("pengenalan")}</p>
      <figure className={r.rajah} aria-label={t("labelRajah")}>
        <ul className={r.barisAplikasi}>
          {APLIKASI.map((a) => (
            <li key={a.kunci} className={r.panel}>
              <div className={r.garis}>
                <GarisUkur label={t(a.garis)} />
              </div>
              <h3 className={r.tajukKecil}>{t(`${a.kunci}.nama`)}</h3>
              <p className={r.teks}>{t(`${a.kunci}.teks`)}</p>
            </li>
          ))}
        </ul>
        <div className={r.sempadan}>
          <div className={r.garis}>
            <GarisUkur label={t("garisRangka")} />
          </div>
        </div>
        <div className={r.panelRangka}>
          <h3 className={r.tajukKecil}>{t("rangkaTajuk")}</h3>
          <ul className={r.pakej}>
            {PAKEJ.map((p) => (
              <li key={p.kunci}>
                <code className={r.token}>{p.nama}</code>
                <span className={r.teks}>{t(`pakej.${p.kunci}`)}</span>
              </li>
            ))}
          </ul>
        </div>
      </figure>
    </section>
  );
}
