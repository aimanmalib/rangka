// Halaman tiada-dijumpai di luar lokaliti (jarang). Akar tidak mempunyai layout, jadi halaman ini
// membawa <html><body> sendiri. Teks dari fail mesej, bukan literal.
// Not-found outside any locale (rare). The root has no layout, so this page owns <html><body>.

import "@rangka/ui/tokens.css";
import en from "@rangka/teras/mesej/en.json";
import ms from "@rangka/teras/mesej/ms.json";
import lamanEn from "../../mesej/en.json";
import lamanMs from "../../mesej/ms.json";
import "./[locale]/global.css";
import s from "./tiadaAkar.module.css";

export default function TiadaAkar() {
  return (
    <html lang="ms">
      <body>
        <header className={s.bar}>
          <span className={s.nama}>{ms.rangka.nama}</span>
        </header>
        <main className={s.lajur}>
          <section lang="ms">
            <h1 className={s.tajuk}>{lamanMs.tiada.tajuk}</h1>
            <p className={s.teks}>{lamanMs.tiada.penerangan}</p>
            <a href="/ms" className={s.pautan}>
              {ms.bahasa.ms}
            </a>
          </section>
          <section lang="en">
            <h2 className={s.tajuk}>{lamanEn.tiada.tajuk}</h2>
            <p className={s.teks}>{lamanEn.tiada.penerangan}</p>
            <a href="/en" className={s.pautan}>
              {en.bahasa.en}
            </a>
          </section>
        </main>
      </body>
    </html>
  );
}
