// Tiada-dijumpai di luar lokaliti. Akar tiada layout, jadi halaman ini membawa <html> dan <body> sendiri.
// Not-found outside any locale. The root has no layout, so this page owns <html> and <body>.

import { lokaliti } from "@rangka/teras";
import "@rangka/ui/tokens.css";
import en from "../../mesej/en.json";
import ms from "../../mesej/ms.json";
import { konfig } from "../konfig";
import s from "./[locale]/aplikasi.module.css";

const mesej = { ms, en };

export default function TiadaAkar() {
  return (
    <html lang={konfig.lokaliti.lalai}>
      <body className={s.korpus}>
        <main className={s.lajur}>
          {lokaliti.map((l) => (
            <section key={l} lang={l}>
              <h1 className={s.tajuk}>{mesej[l].tiada.tajuk}</h1>
              <p className={s.teks}>{mesej[l].tiada.penerangan}</p>
              <a href={`/${l}`} className={s.pautan}>
                {mesej[l].tiada.utama}
              </a>
            </section>
          ))}
        </main>
      </body>
    </html>
  );
}
