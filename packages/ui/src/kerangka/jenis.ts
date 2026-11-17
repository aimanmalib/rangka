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

export interface ItemNavRangka {
  kunci: string;
  href: string;
  label: string;
  ikon: NamaIkon;
  semasa: boolean;
}
