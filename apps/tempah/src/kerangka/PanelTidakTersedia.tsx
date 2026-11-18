import { GarisUkur } from "@rangka/ui/kerangka";
import a from "@/app/[locale]/aplikasi.module.css";
import s from "@/app/[locale]/o/[slug]/tolak.module.css";
import { Link } from "@/i18n/navigation";

interface Props {
  garis: string;
  tajuk: string;
  teks: string;
  /** Link to the organisation day view, as a path without the locale (`/o/<slug>`). */
  href: string;
  pautan: string;
}

/** Shown instead of a grid or a sheet when the sumber is inactive (R14). Renders no sumber data. */
export default function PanelTidakTersedia({ garis, tajuk, teks, href, pautan }: Props) {
  return (
    <main className={a.lajur}>
      <GarisUkur label={garis} />
      <h1 id="tajuk-tidak-tersedia" className={a.tajuk}>
        {tajuk}
      </h1>
      <div className={s.panel} role="status" aria-labelledby="tajuk-tidak-tersedia">
        <p className={s.teks}>{teks}</p>
        <Link href={href} className={s.pautan}>
          {pautan}
        </Link>
      </div>
    </main>
  );
}
