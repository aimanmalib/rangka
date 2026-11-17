import { Link } from "@/i18n/navigation";
import JalurSkrol from "./JalurSkrol";
import s from "./jaluTarikh.module.css";

export interface ItemTarikh {
  tarikh: string;
  href: string;
  /** Short weekday in the user's locale; replaced by `teksHariIni` for today. */
  hari: string;
  nombor: string;
  hariIni: boolean;
  semasa: boolean;
}

interface Props {
  label: string;
  teksHariIni: string;
  item: readonly ItemTarikh[];
}

/** Date strip: one link per bookable date. The strip scrolls sideways inside itself and shows the chosen date. */
export default function JaluTarikh({ label, teksHariIni, item }: Props) {
  return (
    <JalurSkrol label={label} className={s.jalur} tarikh={item.find((i) => i.semasa)?.tarikh ?? ""}>
      <ul className={s.senarai}>
        {item.map((i) => (
          <li key={i.tarikh}>
            <Link
              href={i.href}
              className={`${s.hari} ${i.semasa ? s.semasa : ""}`}
              aria-current={i.semasa ? "date" : undefined}
            >
              <span className={s.nama}>{i.hariIni ? teksHariIni : i.hari}</span>
              <span className={s.nombor}>{i.nombor}</span>
            </Link>
          </li>
        ))}
      </ul>
    </JalurSkrol>
  );
}
