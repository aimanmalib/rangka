// jenis.ts — shared prop types of the shell components.

import type { ComponentType, ReactNode } from "react";
import type { NamaIkon } from "./namaIkon";

/** Link component supplied by the app (e.g. its next-intl Link). packages/ui never imports a router. */
export type KomponenPautan = ComponentType<{
  href: string;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page";
  locale?: string;
  "data-aktif"?: string;
}>;

export interface PilihanBahasa {
  locale: string;
  href: string;
  label: string;
  semasa: boolean;
}

/** Small count pill of a navigation item, e.g. the number of requests waiting. */
export interface LencanaNav {
  /** Short visible figure ("3"). Hidden from assistive technology. */
  teks: string;
  /** Full accessible text ("3 waiting"). Read after the item label. */
  label: string;
}

export interface ItemNavRangka {
  kunci: string;
  href: string;
  label: string;
  ikon: NamaIkon;
  semasa: boolean;
  lencana?: LencanaNav;
}
