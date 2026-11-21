// kekunci.ts: tapis kekunci togol X-ray. Tulen: menerima bentuk ringkas peristiwa, bukan KeyboardEvent penuh.
// Key filter of the X-ray toggle. Pure: takes a minimal event shape, not a full KeyboardEvent.

export interface SasaranKekunci {
  tagName?: string;
  isContentEditable?: boolean;
}

export interface PeristiwaKekunci {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  target?: SasaranKekunci | null;
}

const medanTeks = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** true = peristiwa ini mesti menogol X-ray. x dan X; tidak dengan Ctrl/Meta/Alt, tidak dalam medan teks, tidak berulang. */
export function adalahKekunciXRay(e: PeristiwaKekunci): boolean {
  if (e.key !== "x" && e.key !== "X") return false;
  if (e.ctrlKey === true || e.metaKey === true || e.altKey === true || e.repeat === true) return false;
  const sasaran = e.target;
  if (sasaran === null || sasaran === undefined) return true;
  if (sasaran.isContentEditable === true) return false;
  return !medanTeks.has((sasaran.tagName ?? "").toUpperCase());
}
