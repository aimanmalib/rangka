// TogolBahasa.tsx — language toggle: one link per locale. The app supplies links and labels.

import s from "./bar.module.css";
import type { KomponenPautan, PilihanBahasa } from "./jenis";

interface Props {
  /** aria-label of the <nav> */
  label: string;
  pilihan: PilihanBahasa[];
  Pautan: KomponenPautan;
}

export default function TogolBahasa({ label, pilihan, Pautan }: Props) {
  return (
    <nav aria-label={label} className={s.togol} data-rangka="bahasa">
      {pilihan.map((p) => (
        <Pautan
          key={p.locale}
          href={p.href}
          locale={p.locale}
          className={s.togolLink}
          aria-current={p.semasa ? "page" : undefined}
        >
          {p.label}
        </Pautan>
      ))}
    </nav>
  );
}
