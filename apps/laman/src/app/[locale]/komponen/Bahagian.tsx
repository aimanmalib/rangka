// One showcase section: h2, module-path caption, then the live component.

import type { ReactNode } from "react";
import s from "./komponen.module.css";

interface Props {
  /** Unique within the page; used for the heading id. */
  id: string;
  tajuk: string;
  /** Import path shown under the heading, e.g. "@rangka/ui/komponen · Jadual". Not translated. */
  modul: string;
  children: ReactNode;
}

export default function Bahagian({ id, tajuk, modul, children }: Props) {
  const idTajuk = `tajuk-${id}`;

  return (
    <section className={s.bahagian} aria-labelledby={idTajuk}>
      <div className={s.kepala}>
        <h2 id={idTajuk} className={s.tajukBahagian}>
          {tajuk}
        </h2>
        <p className={s.modul}>
          <code>{modul}</code>
        </p>
      </div>
      {children}
    </section>
  );
}
