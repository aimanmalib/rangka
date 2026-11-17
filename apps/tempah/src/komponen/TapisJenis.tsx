import { Link } from "@/i18n/navigation";
import s from "./tapisJenis.module.css";

export interface ItemJenis {
  /** `null` is the "all types" chip. */
  kunci: string | null;
  label: string;
  href: string;
  semasa: boolean;
}

interface Props {
  label: string;
  item: readonly ItemJenis[];
}

/** Resource type filter: a row of link chips that wraps onto more lines instead of scrolling. */
export default function TapisJenis({ label, item }: Props) {
  return (
    <nav aria-label={label}>
      <ul className={s.senarai}>
        {item.map((i) => (
          <li key={i.kunci ?? "semua"}>
            <Link
              href={i.href}
              className={`${s.cip} ${i.semasa ? s.semasa : ""}`}
              aria-current={i.semasa ? "true" : undefined}
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
