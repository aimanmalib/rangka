import type { ReactNode } from "react";
import GarisUkur from "./GarisUkur";
import s from "./panel.module.css";

/** Class for the link the app puts in the `pautan` slot, so it looks the same in every app. */
export const kelasPautan: string = s.pautan ?? "";

interface Props {
  garis: string;
  tajuk: string;
  teks: string;
  /** The app's own link element (its router `Link` with `className={kelasPautan}`). */
  pautan: ReactNode;
}

/** Shown instead of a grid or a sheet when the target is not available. Renders no data of the target. */
export default function PanelTidakTersedia({ garis, tajuk, teks, pautan }: Props) {
  return (
    <main className={s.lajur} data-rangka="akses">
      <GarisUkur label={garis} />
      <h1 id="tajuk-tidak-tersedia" className={s.tajuk}>
        {tajuk}
      </h1>
      <div className={s.panel} role="status" aria-labelledby="tajuk-tidak-tersedia">
        <p className={s.teks}>{teks}</p>
        {pautan}
      </div>
    </main>
  );
}
