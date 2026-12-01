import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import s from "../laman.module.css";

interface Props {
  organisasi: { slug: string; nama: string; peranan: string }[];
}

// Panel "Organisasi anda": hanya untuk pengguna yang sudah log masuk.
// "Your organisations" panel: signed-in users only.
export default function Organisasi({ organisasi }: Props) {
  const t = useTranslations();

  return (
    <section className={s.organisasi} aria-labelledby="tajuk-organisasi">
      <h2 id="tajuk-organisasi" className={s.tajukPanel}>
        {t("laman.organisasiAnda")}
      </h2>
      <ul className={s.senaraiOrg}>
        {organisasi.map((o) => (
          <li key={o.slug}>
            <Link href={`/o/${o.slug}`} className={s.pautanOrg}>
              <span className={s.namaOrg}>{o.nama}</span>
              <span className={s.peranOrg}>{t(`peranan.${o.peranan}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
