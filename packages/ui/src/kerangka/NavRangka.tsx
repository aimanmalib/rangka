// NavRangka.tsx — skeleton navigation: bottom bar on phone, left rail on desktop.
// Items arrive already filtered, translated and marked active by the app.

import TeksTersembunyi from "../komponen/TeksTersembunyi";
import Ikon from "./Ikon";
import type { ItemNavRangka, KomponenPautan } from "./jenis";
import s from "./nav.module.css";

interface Props {
  /** aria-label of the <nav> */
  label: string;
  item: ItemNavRangka[];
  Pautan: KomponenPautan;
}

export default function NavRangka({ label, item, Pautan }: Props) {
  return (
    <nav aria-label={label} className={s.nav} data-nav-rangka="" data-rangka="navigasi">
      <ul className={s.senarai}>
        {item.map((i) => (
          <li key={i.kunci} className={s.butir}>
            <Pautan
              href={i.href}
              className={s.pautan}
              aria-current={i.semasa ? "page" : undefined}
              data-aktif={i.semasa ? "ya" : undefined}
            >
              <Ikon nama={i.ikon} className={s.ikon} />
              <span className={s.label}>{i.label}</span>
              {i.lencana !== undefined && (
                <>
                  <span className={s.lencana} aria-hidden="true">
                    {i.lencana.teks}
                  </span>
                  <TeksTersembunyi>{i.lencana.label}</TeksTersembunyi>
                </>
              )}
            </Pautan>
          </li>
        ))}
      </ul>
    </nav>
  );
}
