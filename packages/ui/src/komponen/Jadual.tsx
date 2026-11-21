// Jadual.tsx — data table. Shows `kosong` instead of a table when there are no rows.

import type { ReactNode } from "react";
import { useId } from "react";
import s from "./jadual.module.css";
import PetunjukSkrol from "./PetunjukSkrol";
import TeksTersembunyi from "./TeksTersembunyi";

export interface LajurJadual {
  kunci: string;
  label: string;
  /** Numeric column: right-aligned, tabular figures. */
  nombor?: boolean;
  /** Prevent text wrapping: white-space: nowrap. Applied to th and td. */
  tidakBalut?: boolean;
  /** Keep the header text for screen readers only (visually hidden). */
  sembunyiLabel?: boolean;
}

export interface BarisJadual {
  kunci: string;
  sel: Record<string, ReactNode>;
}

interface Props {
  /** Visible caption, rendered outside the scroll region. */
  kapsyen: string;
  lajur: LajurJadual[];
  baris: BarisJadual[];
  /** Rendered instead of the table when `baris` is empty. */
  kosong: ReactNode;
  /** aria-label of the scroll region. */
  labelSkrol: string;
  /** Hint text shown when the table overflows. */
  petunjukSkrol: string;
  /** Extra class on the outer wrapper, e.g. to set `--jadual-lajur-1-min` / `--jadual-lajur-1-max`. */
  kelas?: string;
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

export default function Jadual({ kapsyen, lajur, baris, kosong, labelSkrol, petunjukSkrol, kelas }: Props) {
  const idKapsyen = useId();
  const idKawasan = useId();

  if (baris.length === 0) return <>{kosong}</>;

  return (
    <div className={kelas === undefined || kelas === "" ? s.bungkus : `${s.bungkus} ${kelas}`} data-rangka="jadual">
      <p id={idKapsyen} className={s.kapsyen}>
        {kapsyen}
      </p>
      {/* The region must be reachable by keyboard so its content can be scrolled without a mouse. */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable (WCAG 2.1.1; axe scrollable-region-focusable) */}
      <section id={idKawasan} tabIndex={0} aria-label={labelSkrol} className={s.skrol}>
        <table className={s.jadual} aria-labelledby={idKapsyen}>
          <thead>
            <tr>
              {lajur.map((l) => (
                <th key={l.kunci} scope="col" {...ciriNombor(l)}>
                  {l.sembunyiLabel === true ? <TeksTersembunyi>{l.label}</TeksTersembunyi> : l.label}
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
      <PetunjukSkrol teks={petunjukSkrol} idKawasan={idKawasan} />
    </div>
  );
}
