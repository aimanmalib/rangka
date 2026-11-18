// TiadaAkar.tsx: tiada-dijumpai di luar lokaliti. Akar tiada layout, jadi halaman ini membawa <html> dan <body> sendiri.
// Mesej diberi oleh aplikasi (fail JSON aplikasi), bukan dibaca di sini.
// Not-found outside any locale. The root has no layout, so this page owns <html> and <body>.
// The app passes its messages in; this file reads no JSON itself.

import { type Lokaliti, lokaliti } from "@rangka/teras";
import s from "./kulit.module.css";

export type MesejTiada = { tiada: { tajuk: string; penerangan: string; utama: string } };

export function TiadaAkar({ mesej, lalai }: { mesej: Record<Lokaliti, MesejTiada>; lalai: Lokaliti }) {
  return (
    <html lang={lalai}>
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
