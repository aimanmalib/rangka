import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import TogolBahasaLaman from "@/kerangka/TogolBahasaLaman";
import s from "../laman.module.css";
import TandaJenama from "./TandaJenama";

interface Props {
  /** True when nobody is signed in: the header then shows the Sign in link. */
  tawarkanMasuk: boolean;
}

export default function Kepala({ tawarkanMasuk }: Props) {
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
        {tawarkanMasuk && (
          <Link href="/masuk" className={s.pautanBar}>
            {t("laman.masuk")}
          </Link>
        )}
      </div>
    </header>
  );
}
