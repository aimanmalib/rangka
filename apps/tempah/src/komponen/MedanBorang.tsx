// One field of the settings forms: label, the control, help text and the field's own errors, tied together with
// `aria-describedby` and `aria-invalid`. The control is built by the caller, so an input, a select and a checkbox share it.

import type { ReactNode } from "react";
import s from "./medanBorang.module.css";

/** What the control must spread on itself. */
export interface PropKawalan {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  className: string;
}

interface Props {
  id: string;
  label: string;
  /** Translated errors of this field. */
  ralat?: readonly string[];
  bantuan?: string;
  /** Checkbox style: the control first, the label beside it. */
  sebaris?: boolean;
  /** Id of an error element the caller renders for a group of fields; named by this control while it exists. */
  bersama?: string | undefined;
  children: (p: PropKawalan) => ReactNode;
}

export default function MedanBorang({ id, label, ralat = [], bantuan, sebaris = false, bersama, children }: Props) {
  const idBantuan = `${id}-bantuan`;
  const idRalat = `${id}-ralat`;
  const penerangan = [bantuan === undefined ? null : idBantuan, ralat.length > 0 ? idRalat : null, bersama ?? null]
    .filter((x): x is string => x !== null)
    .join(" ");
  const kawalan = children({
    id,
    className: (sebaris ? s.kotak : s.kawalan) ?? "",
    ...(penerangan === "" ? {} : { "aria-describedby": penerangan }),
    ...(ralat.length > 0 || bersama !== undefined ? { "aria-invalid": true as const } : {}),
  });
  const teksLabel = (
    <label htmlFor={id} className={s.label}>
      {label}
    </label>
  );

  return (
    <div className={s.medan} data-medan="">
      {sebaris ? (
        <div className={s.sebaris}>
          {kawalan}
          {teksLabel}
        </div>
      ) : (
        <>
          {teksLabel}
          {kawalan}
        </>
      )}
      {bantuan !== undefined && (
        <p id={idBantuan} className={s.bantuan}>
          {bantuan}
        </p>
      )}
      {ralat.length > 0 && <SenaraiRalat id={idRalat} ralat={ralat} />}
    </div>
  );
}

/** The translated errors of a field (or of a group of fields) as lines with a stripe, never colour alone. */
export function SenaraiRalat({ id, ralat }: { id: string; ralat: readonly string[] }) {
  return (
    <div id={id} className={s.senaraiRalat}>
      {ralat.map((teks, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a static list of strings, replaced as a whole
        <p key={`${i}-${teks}`} className={s.ralat}>
          {teks}
        </p>
      ))}
    </div>
  );
}
