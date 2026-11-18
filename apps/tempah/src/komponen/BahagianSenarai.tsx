// A titled section of a list screen: a heading, then the ruled list or one line saying it is empty. Server component.

import type { ReactNode } from "react";
import s from "./senarai.module.css";

interface Props {
  id: string;
  tajuk: string;
  /** How many rows `children` holds. */
  bil: number;
  /** Shown instead of the list when `bil` is 0. */
  kosong: string;
  children: ReactNode;
}

export default function BahagianSenarai({ id, tajuk, bil, kosong, children }: Props) {
  return (
    <section className={s.bahagian} aria-labelledby={id}>
      <h2 id={id} className={s.tajukBahagian}>
        {tajuk}
      </h2>
      {bil === 0 ? <p className={s.kosong}>{kosong}</p> : <ul className={s.senarai}>{children}</ul>}
    </section>
  );
}
