// LapisanXRay.tsx: satu lapisan tetap (tidak menerima ikutan tetikus, tersembunyi daripada pembaca skrin) yang melukis
// bingkai ukur --pensel dan label. Tiada keadaan, tiada hook: item sudah dikira oleh susunLapisan.
// Item tanpa label (tiada ruang bebas) hanya dilukis bingkainya.
// One fixed layer (no pointer events, hidden from screen readers) drawing the --pensel measuring frames and labels.
// No state, no hooks: the items are already computed by susunLapisan. An item with no label gets its frame only.

import type { ItemLapisan } from "./susun";
import s from "./xray.module.css";

interface Props {
  item: readonly ItemLapisan[];
  /** Garis "dilukis" sekali (600 ms) ketika X-ray baru dihidupkan. / The lines are drawn once, when X-ray has just turned on. */
  lukis: boolean;
}

export default function LapisanXRay({ item, lukis }: Props) {
  return (
    <div className={lukis ? `${s.lapisan} ${s.lukis}` : s.lapisan} aria-hidden="true" data-xray-lapisan="">
      <svg className={s.svg} width="100%" height="100%" aria-hidden="true" focusable="false">
        {item.map((i) => (
          <path key={i.id} d={i.jalur} pathLength={1} className={s.garis} data-xray-kunci={i.kunci} />
        ))}
      </svg>
      {item.map((i) =>
        i.label === null ? null : (
          <span
            key={i.id}
            className={i.label.gaya === "gelap" ? `${s.label} ${s.gelap}` : `${s.label} ${s.terang}`}
            style={{ left: i.label.kiri, top: i.label.atas, height: i.label.tinggi }}
            data-xray-label=""
            data-xray-kunci={i.kunci}
          >
            {i.label.teks}
          </span>
        ),
      )}
      {/* Sonda ukur: kelas label yang sama, tersembunyi; ukurTeks membaca lebar sebenar teks daripadanya. */}
      <span className={`${s.label} ${s.sonda}`} data-xray-sonda="" />
    </div>
  );
}
