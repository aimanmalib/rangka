// KeadaanRalat.tsx — error state, announced to screen readers (role="alert").

import type { ReactNode } from "react";
import s from "./keadaan.module.css";

interface Props {
  tajuk: string;
  teks?: string;
  tindakan?: ReactNode;
}

export default function KeadaanRalat({ tajuk, teks, tindakan }: Props) {
  return (
    <div role="alert" className={`${s.panel} ${s.ralat}`} data-rangka="keadaan">
      <p className={s.tajuk}>{tajuk}</p>
      {teks !== undefined && <p className={s.teks}>{teks}</p>}
      {tindakan !== undefined && <div className={s.tindakan}>{tindakan}</div>}
    </div>
  );
}
