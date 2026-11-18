import { GarisUkur } from "@rangka/ui/kerangka";
import a from "@/app/[locale]/aplikasi.module.css";
import s from "@/app/[locale]/o/[slug]/tolak.module.css";

interface Props {
  garis: string;
  tajuk: string;
  teks: string;
}

/** Refusal shown to a role that may not open an admin screen (R10). Renders no form and no data. */
export default function PanelTiadaAkses({ garis, tajuk, teks }: Props) {
  return (
    <main className={a.lajur}>
      <GarisUkur label={garis} />
      <h1 id="tajuk-tiada-akses" className={a.tajuk}>
        {tajuk}
      </h1>
      <div className={s.panel} role="alert" aria-labelledby="tajuk-tiada-akses">
        <p className={s.teks}>{teks}</p>
      </div>
    </main>
  );
}
