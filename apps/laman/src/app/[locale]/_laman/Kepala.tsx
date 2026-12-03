import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import TogolBahasaLaman from "@/kerangka/TogolBahasaLaman";
import s from "../laman.module.css";
import TandaJenama from "./TandaJenama";

export default function Kepala() {
  const t = useTranslations();

  return (
    <header className={s.bar}>
      <Link href="/" className={s.jenama}>
        <TandaJenama saiz={32} />
        <span className={s.nama}>{t("rangka.nama")}</span>
      </Link>
      <div className={s.kanan}>
        <a href="#untuk-juri" className={s.pautanBar}>
          {t("laman.untukJuriNav")}
        </a>
        <TogolBahasaLaman />
      </div>
    </header>
  );
}
