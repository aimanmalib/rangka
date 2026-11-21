// KeadaanKosong.tsx — calm empty state. Text and the action arrive as props.

import type { ReactNode } from "react";
import Ikon from "../kerangka/Ikon";
import type { NamaIkon } from "../kerangka/namaIkon";
import s from "./keadaan.module.css";

interface Props {
  tajuk: string;
  teks?: string;
  tindakan?: ReactNode;
  ikon?: NamaIkon;
}

export default function KeadaanKosong({ tajuk, teks, tindakan, ikon }: Props) {
  return (
    <div className={`${s.panel} ${s.kosong}`} data-rangka="keadaan">
      {ikon !== undefined && <Ikon nama={ikon} className={s.ikon} />}
      <p className={s.tajuk}>{tajuk}</p>
      {teks !== undefined && <p className={s.teks}>{teks}</p>}
      {tindakan !== undefined && <div className={s.tindakan}>{tindakan}</div>}
    </div>
  );
}
