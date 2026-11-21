// namaIkon.ts — names of the shell icons. Kept free of JSX and CSS so config code
// (apps/laman/next.config.ts via konfigLaman.ts) can import it from "@rangka/ui".

export const namaIkon = ["rumah", "gear", "keluar", "orang", "kalendar", "senarai", "semak", "carta", "ukur"] as const;

export type NamaIkon = (typeof namaIkon)[number];
