// Jadual.tsx — data table. Shows `kosong` instead of a table when there are no rows.

import type { ReactNode } from "react";
import s from "./jadual.module.css";

export interface LajurJadual {
  kunci: string;
  label: string;
  /** Numeric column: right-aligned, tabular figures. */
  nombor?: boolean;
  /** Prevent text wrapping: white-space: nowrap. Applied to th and td. */
  tidakBalut?: boolean;
}

export interface BarisJadual {
  kunci: string;
  sel: Record<string, ReactNode>;
}

interface Props {
  /** Visible caption. */
  kapsyen: string;
  lajur: LajurJadual[];
  baris: BarisJadual[];
  /** Rendered instead of the table when `baris` is empty. */
  kosong: ReactNode;
  /** aria-label of the scroll region. */
  labelSkrol: string;
}

// `data-nombor` and `data-tidak-balut` mirror the classes so tests do not depend on CSS-module class names.
function ciriNombor(lajur: LajurJadual) {
  const attrs: Record<string, string> = {};
  const kelasNombor: (string | undefined)[] = [];

  if (lajur.nombor === true) {
    kelasNombor.push(s.nombor);
    attrs["data-nombor"] = "ya";
  }
  if (lajur.tidakBalut === true) {
    kelasNombor.push(s.tidakBalut);
    attrs["data-tidak-balut"] = "ya";
  }

  const kelasGabung = kelasNombor.filter((k): k is string => typeof k === "string" && k.length > 0).join(" ");
  if (kelasGabung.length > 0) {
    attrs.className = kelasGabung;
  }

  return attrs;
}

export default function Jadual({ kapsyen, lajur, baris, kosong, labelSkrol }: Props) {
  if (baris.length === 0) return <>{kosong}</>;

  return (
    // The region must be reachable by keyboard so its content can be scrolled without a mouse.
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1; axe scrollable-region-focusable)
    <section tabIndex={0} aria-label={labelSkrol} className={s.skrol}>
      <table className={s.jadual}>
        <caption className={s.kapsyen}>{kapsyen}</caption>
        <thead>
          <tr>
            {lajur.map((l) => (
              <th key={l.kunci} scope="col" {...ciriNombor(l)}>
                {l.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {baris.map((b) => (
            <tr key={b.kunci}>
              {lajur.map((l) => (
                <td key={l.kunci} {...ciriNombor(l)}>
                  {b.sel[l.kunci]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
