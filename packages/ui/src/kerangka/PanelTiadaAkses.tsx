import type { ReactNode } from "react";
import GarisUkur from "./GarisUkur";
import s from "./panel.module.css";

interface Props {
  garis: string;
  tajuk: string;
  teks: string;
  /** Optional link below the text (a slot, so this package imports no app router). */
  pautan?: ReactNode;
}

/** Refusal shown to a role that may not open an admin screen. Renders no form and no data. */
export default function PanelTiadaAkses({ garis, tajuk, teks, pautan }: Props) {
  return (
    <main className={s.lajur} data-rangka="akses">
      <GarisUkur label={garis} />
      <h1 id="tajuk-tiada-akses" className={s.tajuk}>
        {tajuk}
      </h1>
      <div className={s.panel} role="alert" aria-labelledby="tajuk-tiada-akses">
        <p className={s.teks}>{teks}</p>
        {pautan}
      </div>
    </main>
  );
}
