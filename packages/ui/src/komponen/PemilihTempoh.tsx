// PemilihTempoh.tsx — the period controls of a report page: a week/month switch, previous and next links and the period
// text. Server-safe (no hooks, no state). The app passes its own link component and every text; no message lookup here.

import type { ComponentType, ReactNode } from "react";
import s from "./pemilihTempoh.module.css";

/** Link component supplied by the app (its next-intl Link). `@rangka/ui` never imports a router. */
export type PautanTempoh = ComponentType<{
  href: string;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page";
  rel?: string;
}>;

export interface PilihanTempoh {
  kunci: string;
  label: string;
  href: string;
}

export interface PindahTempoh {
  label: string;
  /** `null` at the end of the allowed range: a disabled span, no link. */
  href: string | null;
}

interface Props {
  Pautan: PautanTempoh;
  /** aria-label of the switch `<nav>`. */
  labelNav: string;
  pilihan: readonly PilihanTempoh[];
  /** `kunci` of the current choice. */
  semasa: string;
  sebelum: PindahTempoh;
  selepas: PindahTempoh;
  /** The period as text, announced politely when it changes. */
  teksTempoh: string;
}

/** Line chevron; shown on phone only (CSS). The link text is the accessible name. */
function Chevron({ arah }: { arah: "kiri" | "kanan" }) {
  return (
    <svg
      className={s.chevron}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={arah === "kiri" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

function Pindah({ Pautan, arah, pindah }: { Pautan: PautanTempoh; arah: "kiri" | "kanan"; pindah: PindahTempoh }) {
  const isi = (
    <>
      {arah === "kiri" && <Chevron arah="kiri" />}
      <span className={s.teksPindah}>{pindah.label}</span>
      {arah === "kanan" && <Chevron arah="kanan" />}
    </>
  );
  if (pindah.href === null) {
    return (
      <span className={s.pautanPindah} aria-disabled="true">
        {isi}
      </span>
    );
  }
  return (
    <Pautan href={pindah.href} className={s.pautanPindah} rel={arah === "kiri" ? "prev" : "next"}>
      {isi}
    </Pautan>
  );
}

export default function PemilihTempoh({ Pautan, labelNav, pilihan, semasa, sebelum, selepas, teksTempoh }: Props) {
  return (
    <>
      <nav aria-label={labelNav} data-rangka="tempoh">
        <ul className={s.suis}>
          {pilihan.map((p) => (
            <li key={p.kunci}>
              <Pautan href={p.href} className={s.pilihan} aria-current={p.kunci === semasa ? "page" : undefined}>
                {p.label}
              </Pautan>
            </li>
          ))}
        </ul>
      </nav>
      <div className={s.pindah}>
        <Pindah Pautan={Pautan} arah="kiri" pindah={sebelum} />
        <p className={s.tempoh} aria-live="polite">
          {teksTempoh}
        </p>
        <Pindah Pautan={Pautan} arah="kanan" pindah={selepas} />
      </div>
    </>
  );
}
