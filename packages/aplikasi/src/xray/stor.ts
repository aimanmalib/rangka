// stor.ts: keadaan hidup/mati X-ray, dikongsi XRay dan TogolXRay (dua komponen klien yang berjauhan dalam pokok).
// Satu stor modul untuk useSyncExternalStore; sessionStorage menyimpannya semasa navigasi. Tiada React di sini.
// On/off state of X-ray, shared by XRay and TogolXRay (two client components far apart in the tree).
// One module store for useSyncExternalStore; sessionStorage keeps it across navigation. No React here.

export interface Storan {
  getItem(kunci: string): string | null;
  setItem(kunci: string, nilai: string): void;
  removeItem(kunci: string): void;
}

export const kunciStoran = "rangka.xray";
/** Parameter URL yang menghidupkan mod: ?xray=1 hidup, ?xray=0 mati. / URL parameter: ?xray=1 on, ?xray=0 off. */
export const parameterUrl = "xray";

let hidup = false;
const pelanggan = new Set<() => void>();

/** sessionStorage jika ada dan boleh diakses (mod peribadi atau dasar kuki boleh melontar). */
export function storanSesi(): Storan | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function bacaHidup(): boolean {
  return hidup;
}

export function langgan(panggil: () => void): () => void {
  pelanggan.add(panggil);
  return () => {
    pelanggan.delete(panggil);
  };
}

export function tetapHidup(nilai: boolean, storan: Storan | null = storanSesi()): void {
  if (nilai === hidup) return;
  hidup = nilai;
  try {
    if (nilai) storan?.setItem(kunciStoran, "1");
    else storan?.removeItem(kunciStoran);
  } catch {
    // Storan penuh atau dilarang: mod masih berfungsi untuk halaman ini. / Storage full or blocked: the mode still works on this page.
  }
  for (const p of pelanggan) p();
}

export function togolHidup(storan: Storan | null = storanSesi()): void {
  tetapHidup(!hidup, storan);
}

/** Keadaan awal: ?xray= dalam URL menang, kemudian sessionStorage, kemudian mati. */
export function mulaDariPersekitaran(carian: string, storan: Storan | null = storanSesi()): void {
  const param = new URLSearchParams(carian).get(parameterUrl);
  if (param === "1") {
    tetapHidup(true, storan);
    return;
  }
  if (param === "0") {
    tetapHidup(false, storan);
    return;
  }
  let disimpan: string | null = null;
  try {
    disimpan = storan?.getItem(kunciStoran) ?? null;
  } catch {
    disimpan = null;
  }
  if (disimpan === "1") tetapHidup(true, storan);
}

/** Untuk ujian sahaja. / Tests only. */
export function semulaStor(): void {
  hidup = false;
  pelanggan.clear();
}
