// Memuat.tsx — loading placeholder. `label` is read by screen readers only; the bars are decoration.

import s from "./memuat.module.css";
import sembunyi from "./tersembunyi.module.css";

interface Props {
  label: string;
  /** Number of grey bars. */
  baris?: number;
}

export default function Memuat({ label, baris = 3 }: Props) {
  const bil = Math.max(1, Math.floor(baris));

  return (
    <div role="status" aria-live="polite" className={s.memuat}>
      <span className={sembunyi.tersembunyi}>{label}</span>
      {Array.from({ length: bil }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static, identical placeholders that never reorder
        <div key={i} className={s.bar} aria-hidden="true" />
      ))}
    </div>
  );
}
