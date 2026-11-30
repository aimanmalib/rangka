// Home page of an app: top bar, ruler, title, intro, optional demo block and the sign-in link. Presentational only:
// the app passes text already translated, its own language toggle and its own locale-aware sign-in link.
// Halaman utama aplikasi: bar atas, garis ukur, tajuk, pengenalan, blok demo (jika ada) dan pautan masuk.

import { GarisUkur } from "@rangka/ui/kerangka";
import type { ReactNode } from "react";
import type { PropsDemo } from "../demo";
import ButangDemo from "../masuk/ButangDemo";
import TogolXRay from "../xray/TogolXRay";
import s from "./kulit.module.css";

export type { KunciRumah, PilihanHalamanRumah } from "./halamanRumah";
export { halamanRumah } from "./halamanRumah";

export interface PropsRumahAplikasi {
  nama: string;
  garis: string;
  tajuk: string;
  pengenalan: string;
  lokal: string;
  demo: PropsDemo | undefined;
  togolBahasa: ReactNode;
  pautanMasuk: ReactNode;
}

export default function RumahAplikasi({
  nama,
  garis,
  tajuk,
  pengenalan,
  lokal,
  demo,
  togolBahasa,
  pautanMasuk,
}: PropsRumahAplikasi) {
  return (
    <>
      <header className={s.bar} data-rangka="bar">
        <span className={s.nama}>{nama}</span>
        <div className={s.kumpulan}>
          {togolBahasa}
          <TogolXRay />
        </div>
      </header>
      <main className={s.lajur}>
        <GarisUkur label={garis} />
        <h1 className={s.tajuk}>{tajuk}</h1>
        <p className={s.teks}>{pengenalan}</p>
        {demo && (
          <ButangDemo
            lokal={lokal}
            butang={demo.butang}
            umurJam={demo.umurJam}
            tetingkapMinit={demo.tetingkapMinit}
            ralat={null}
            minit={null}
            pemisah={false}
          />
        )}
        {pautanMasuk}
      </main>
    </>
  );
}
