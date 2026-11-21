// Ikon.tsx — SVG line icons, 24 px, stroke currentColor 1.75, decorative (aria-hidden).

import type { ReactElement } from "react";
import { type NamaIkon, namaIkon } from "./namaIkon";

export { type NamaIkon, namaIkon };

const bentuk: Record<NamaIkon, ReactElement> = {
  rumah: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5h4v5" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </>
  ),
  keluar: (
    <>
      <path d="M9.5 4.5h-4v15h4" />
      <path d="M15 8l4 4-4 4" />
      <path d="M19 12H9.5" />
    </>
  ),
  orang: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" />
    </>
  ),
  kalendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="1.5" />
      <path d="M4 10h16" />
      <path d="M8.5 3.5v4M15.5 3.5v4" />
      <path d="M8 14h2M14 14h2" />
    </>
  ),
  senarai: (
    <>
      <path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20" />
      <path d="M4 6.5h1.5M4 12h1.5M4 17.5h1.5" />
    </>
  ),
  semak: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5.5" />
    </>
  ),
  carta: (
    <>
      <path d="M3.5 20h17" />
      <path d="M6.5 20v-7M12 20V5M17.5 20v-10.5" />
    </>
  ),
  ukur: (
    <>
      <path d="M4 6v12M20 6v12" />
      <path d="M4 12h16" />
      <path d="M8 9l-4 3 4 3M16 9l4 3-4 3" />
    </>
  ),
};

interface Props {
  nama: NamaIkon;
  className?: string;
}

export default function Ikon({ nama, className }: Props) {
  return (
    <svg
      className={className}
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {bentuk[nama]}
    </svg>
  );
}
