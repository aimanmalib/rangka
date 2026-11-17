// KerangkaAplikasi.tsx — shell wrapper: org theme, top bar, optional navigation + content column.
// Without `nav` the children follow the bar directly (refusal pages).

import type { ReactNode } from "react";
import s from "./kerangka.module.css";
import { gayaTema } from "./tema";

interface Props {
  /** Org colour; applied as --papan only when it is a valid hex colour */
  warna?: string;
  bar: ReactNode;
  nav?: ReactNode;
  children: ReactNode;
}

export default function KerangkaAplikasi({ warna, bar, nav, children }: Props) {
  return (
    <div className={s.kerangka} style={gayaTema(warna)}>
      {bar}
      {nav === undefined ? (
        children
      ) : (
        <div className={s.badan}>
          {nav}
          <div className={s.kandungan}>{children}</div>
        </div>
      )}
    </div>
  );
}
