// Medan.tsx — label + control + hint + error. All text arrives as props.
// The control is rendered by `children` from the attributes this component computes.

import type { ReactNode } from "react";
import { type AtributMedan, adaTeks, atributMedan, idPetunjuk, idRalat } from "./atributMedan";
import s from "./medan.module.css";

interface Props {
  id: string;
  label: string;
  petunjuk?: string;
  ralat?: string;
  wajib?: boolean;
  /** Marker shown after the label when `wajib` is set (the app supplies the text). */
  tandaWajib?: string;
  children: (atribut: AtributMedan) => ReactNode;
}

export default function Medan({ id, label, petunjuk, ralat, wajib, tandaWajib, children }: Props) {
  const atribut = atributMedan(id, { petunjuk, ralat, wajib });

  return (
    <div className={s.medan} data-medan="" data-rangka="borang">
      <label htmlFor={id} className={s.label}>
        {label}
        {wajib === true && adaTeks(tandaWajib) && (
          <span className={s.tanda} aria-hidden="true">
            {tandaWajib}
          </span>
        )}
      </label>
      {children(atribut)}
      {adaTeks(petunjuk) && (
        <p id={idPetunjuk(id)} className={s.petunjuk}>
          {petunjuk}
        </p>
      )}
      {adaTeks(ralat) && (
        <p id={idRalat(id)} className={s.ralat}>
          {ralat}
        </p>
      )}
    </div>
  );
}
