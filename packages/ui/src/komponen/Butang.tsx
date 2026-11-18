// Butang.tsx — button. No text of its own: label comes from children, busy label from `labelSedang`.

import type { ComponentPropsWithoutRef } from "react";
import s from "./butang.module.css";

export type JenisButang = "utama" | "kedua" | "bahaya" | "bahayaPenuh";

interface Props extends ComponentPropsWithoutRef<"button"> {
  jenis?: JenisButang;
  /** Busy: disabled + aria-busy. */
  sedang?: boolean;
  /** Shown instead of the children while busy; the button keeps the wider of the two widths. */
  labelSedang?: string;
}

export default function Butang({
  jenis = "utama",
  sedang = false,
  labelSedang,
  type = "button",
  className,
  disabled,
  children,
  ...sisa
}: Props) {
  const kelas = [s.butang, s[jenis], className].filter(Boolean).join(" ");

  return (
    <button
      {...sisa}
      type={type}
      className={kelas}
      disabled={disabled === true || sedang}
      aria-busy={sedang ? true : undefined}
    >
      {sedang && labelSedang !== undefined ? (
        <span className={s.tindih}>
          <span className={s.asal} aria-hidden="true">
            {children}
          </span>
          <span>{labelSedang}</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
}
