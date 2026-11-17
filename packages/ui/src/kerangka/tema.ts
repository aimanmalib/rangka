// tema.ts — org colour for the shell. Only plain hex colours pass, so a stored
// setting can never inject other CSS through the style attribute.

import type { CSSProperties } from "react";

const hexSah = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** #rgb or #rrggbb only. */
export function warnaSah(warna: string): boolean {
  return hexSah.test(warna);
}

/** Style object that sets --papan; empty object when the colour is not valid. */
export function gayaTema(warna: string | undefined): CSSProperties {
  if (warna === undefined || !warnaSah(warna)) return {};
  return { ["--papan" as string]: warna } as CSSProperties;
}
