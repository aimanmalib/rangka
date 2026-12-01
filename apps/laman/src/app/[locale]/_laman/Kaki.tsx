import { useTranslations } from "next-intl";
import { konfigLaman } from "@/lib/konfigLaman";
import b from "../bahagian.module.css";
import TandaJenama from "./TandaJenama";

export default function Kaki() {
  const t = useTranslations("laman.kaki");
  const { pautan } = konfigLaman;

  return (
    <footer className={b.kaki}>
      <div className={b.dalam}>
        <div className={b.kakiAtas}>
          <TandaJenama saiz={24} />
          <ul className={b.kakiPautan}>
            <li>
              <a href={pautan.repo} className={b.pautanKaki}>
                {t("repo")}
              </a>
            </li>
            <li>
              <a href={pautan.lesen} className={b.pautanKaki}>
                {t("lesen")}
              </a>
            </li>
          </ul>
        </div>
        <p className={b.kakiTeks}>{t("pembina")}</p>
        <p className={b.kakiTeks}>{t("acara")}</p>
      </div>
    </footer>
  );
}
