// KerangkaAplikasi.tsx — shell wrapper: org theme, top bar, optional navigation + content column.
// Without `nav` the children follow the bar directly (refusal pages). `lebarPenuh` lifts the 960 px cap of the content
// column (a projector page); the rail, the bottom bar and the print rules stay as they are.

import type { ReactNode } from "react";
import s from "./kerangka.module.css";
import { gayaTema } from "./tema";

interface Props {
  /** Org colour; applied as --papan only when it is a valid hex colour */
  warna?: string;
  bar: ReactNode;
  nav?: ReactNode;
  /** The content column uses the full width beside the rail instead of at most 960 px. Default false. */
  lebarPenuh?: boolean;
  children: ReactNode;
}

export default function KerangkaAplikasi({ warna, bar, nav, lebarPenuh = false, children }: Props) {
  return (
    <div className={s.kerangka} style={gayaTema(warna)}>
      {bar}
      {nav === undefined ? (
        children
      ) : (
        <div className={s.badan}>
          {nav}
          <div className={lebarPenuh ? `${s.kandungan} ${s.kandunganPenuh}` : s.kandungan}>{children}</div>
        </div>
      )}
    </div>
  );
}
