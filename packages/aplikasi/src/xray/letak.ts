// letak.ts: letak label sebagai anotasi ukuran di LUAR bingkai, tanpa bertindih. Tulen, tiada DOM.
// Label placement as dimension annotations OUTSIDE the frame, never overlapping. Pure, no DOM.

/** Jarak minimum label dari tepi viewport (px). / Minimum distance of a label from the viewport edge. */
export const JARAK_TEPI = 4;
/** Tinggi label (px): satu baris 13 px + sempadan 1 px. Sumber tunggal; CSS tidak mengulanginya. / Label height, single source. */
export const TINGGI_LABEL = 20;
/** Ruang kosong minimum antara dua label, atau label dan ringkasan (px). / Minimum gap between two labels, or a label and the summary. */
export const JARAK_LABEL = 2;
/** Paling banyak berapa kedudukan disemak ketika label digeser di sepanjang tepi. / Most positions tried while sliding along an edge. */
const LANGKAH_MAKS = 24;

export interface Kotak {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Pandang {
  lebar: number;
  tinggi: number;
}

/** Segi empat label atau ringkasan, dalam koordinat viewport. / A label or summary rectangle in viewport coordinates. */
export interface Segi {
  kiri: number;
  atas: number;
  lebar: number;
  tinggi: number;
}

/** Dua segi empat bertindih bila jarak antara keduanya kurang daripada `jarak` (0: bersentuhan tidak dikira). */
export function bertindih(a: Segi, b: Segi, jarak = 0): boolean {
  return (
    a.kiri < b.kiri + b.lebar + jarak &&
    b.kiri < a.kiri + a.lebar + jarak &&
    a.atas < b.atas + b.tinggi + jarak &&
    b.atas < a.atas + a.tinggi + jarak
  );
}

/** Kotak sebagai segi empat. / A box as a rectangle. */
export function segiKotak(k: Kotak): Segi {
  return { kiri: k.left, atas: k.top, lebar: k.width, tinggi: k.height };
}

function hadkan(nilai: number, rendah: number, tinggi: number): number {
  return Math.min(Math.max(nilai, rendah), Math.max(rendah, tinggi));
}

/** Kedudukan mendatar: bermula di tepi kiri bingkai, kemudian digeser ke arah tepi kanan (label kekal di dalam viewport). */
function kedudukanMendatar(kotak: Kotak, lebar: number, vp: Pandang): number[] {
  const maks = vp.lebar - JARAK_TEPI - lebar;
  const mula = hadkan(kotak.left, JARAK_TEPI, maks);
  const hujung = hadkan(kotak.left + kotak.width - lebar, JARAK_TEPI, maks);
  const hasil = [mula];
  if (hujung !== mula) {
    const jarak = hujung - mula;
    const langkah = Math.max(TINGGI_LABEL, Math.abs(jarak) / LANGKAH_MAKS);
    const arah = Math.sign(jarak);
    for (let x = mula + arah * langkah; arah * x < arah * hujung; x += arah * langkah) hasil.push(Math.round(x));
    hasil.push(hujung);
  }
  return hasil;
}

function dalamPandangMenegak(atas: number, vp: Pandang): boolean {
  return atas >= JARAK_TEPI && atas + TINGGI_LABEL <= vp.tinggi - JARAK_TEPI;
}

/**
 * Semua kedudukan yang dibenarkan, mengikut keutamaan: di atas tepi atas (bawah label menyentuh garis), di bawah tepi bawah,
 * kemudian kedua-duanya digeser di sepanjang tepi. Di dalam kotak hanya sebagai jalan terakhir, untuk kotak yang
 * setinggi atau lebih tinggi daripada viewport (tiada tepi di luar yang kelihatan).
 */
export function calonLetak(kotak: Kotak, lebarLabel: number, vp: Pandang): Segi[] {
  const lebar = Math.min(lebarLabel, Math.max(0, vp.lebar - 2 * JARAK_TEPI));
  const xs = kedudukanMendatar(kotak, lebar, vp);
  const baris: number[] = [kotak.top - TINGGI_LABEL, kotak.top + kotak.height].filter((y) =>
    dalamPandangMenegak(y, vp),
  );
  const hasil: Segi[] = [];
  // Mula-mula tepi kiri di atas dan di bawah, baru geseran. / Left end above and below first, then the slides.
  for (const x of xs.slice(0, 1)) for (const atas of baris) hasil.push({ kiri: x, atas, lebar, tinggi: TINGGI_LABEL });
  for (const x of xs.slice(1)) for (const atas of baris) hasil.push({ kiri: x, atas, lebar, tinggi: TINGGI_LABEL });
  if (kotak.height >= vp.tinggi) {
    const atas = hadkan(kotak.top, JARAK_TEPI, vp.tinggi - JARAK_TEPI - TINGGI_LABEL);
    for (const x of xs) hasil.push({ kiri: x, atas, lebar, tinggi: TINGGI_LABEL });
  }
  const dalam = calonDalamBawah(kotak, lebarLabel, vp);
  if (dalam !== null) hasil.push(dalam);
  return hasil;
}

/** Kotak setinggi sekurang-kurangnya sekian pecahan viewport layak mendapat label di dalam, sepanjang tepi bawah. */
export const PECAHAN_KOTAK_TINGGI = 0.4;

/**
 * Calon di dalam kotak tinggi (tinggi ≥ 40 % viewport), sepanjang tepi BAWAH, rata kiri. Bila tepi bawah kotak di luar
 * viewport, label melekat pada tepi bawah viewport. null bila kotak terlalu rendah atau tiada ruang di dalam kotak.
 */
export function calonDalamBawah(kotak: Kotak, lebarLabel: number, vp: Pandang): Segi | null {
  if (kotak.height < PECAHAN_KOTAK_TINGGI * vp.tinggi) return null;
  const lebar = Math.min(lebarLabel, Math.max(0, vp.lebar - 2 * JARAK_TEPI));
  const atas = Math.min(kotak.top + kotak.height - TINGGI_LABEL, vp.tinggi - JARAK_TEPI - TINGGI_LABEL);
  if (atas < kotak.top || !dalamPandangMenegak(atas, vp)) return null;
  const kiri = kedudukanMendatar(kotak, lebar, vp)[0] ?? JARAK_TEPI;
  return { kiri, atas, lebar, tinggi: TINGGI_LABEL };
}

/**
 * Kedudukan pertama yang tidak bertindih dengan apa-apa dalam `terpakai` (label yang sudah diletak, ringkasan);
 * `null` bila tiada yang muat: bingkai dilukis tanpa label.
 */
export function letakLabel(
  kotak: Kotak,
  lebarLabel: number,
  vp: Pandang,
  terpakai: readonly Segi[],
  kotakLain: readonly Kotak[] = [],
): Segi | null {
  // Calon bebas daripada label lain dikira dahulu; di antaranya yang tidak menindih bingkai kawasan lain didahulukan.
  // Candidates free of other labels come first; among them, those not crossing another region's frame rank first.
  const bebas = calonLetak(kotak, lebarLabel, vp).filter((c) => !terpakai.some((t) => bertindih(c, t, JARAK_LABEL)));
  const bersih = bebas.find((c) => !kotakLain.some((k) => bertindih(c, segiKotak(k))));
  if (bersih !== undefined) return bersih;
  if (bebas[0] !== undefined) return bebas[0];
  // Jalan terakhir: label tepi bawah di dalam kotak tinggi dinaikkan tepat di atas apa yang menghalang (cth ringkasan).
  let dalam = calonDalamBawah(kotak, lebarLabel, vp);
  for (let i = 0; dalam !== null && i <= terpakai.length; i++) {
    const c: Segi = dalam;
    const halang = terpakai.find((t) => bertindih(c, t, JARAK_LABEL));
    if (halang === undefined) return c;
    const atas = halang.atas - JARAK_LABEL - TINGGI_LABEL;
    dalam = atas >= kotak.top && atas >= JARAK_TEPI ? { ...c, atas } : null;
  }
  return calonTolakBawah(kotak, lebarLabel, vp, terpakai);
}

/**
 * Calon "di bawah, ditolak ke bawah": mula tepat di bawah tepi bawah bingkai, rata kiri, lalu turun melepasi label atau
 * ringkasan yang menghalang. Paling jauh 2 tinggi label + 2 jarak dari tepi bawah bingkai; kekal di dalam viewport.
 * Tidak pernah bertindih dengan `terpakai`; `null` bila tiada tempat.
 * Candidate below the frame, pushed down past obstacles (at most 2 label heights + gaps), inside the viewport.
 */
export function calonTolakBawah(kotak: Kotak, lebarLabel: number, vp: Pandang, terpakai: readonly Segi[]): Segi | null {
  const lebar = Math.min(lebarLabel, Math.max(0, vp.lebar - 2 * JARAK_TEPI));
  const kiri = kedudukanMendatar(kotak, lebar, vp)[0] ?? JARAK_TEPI;
  const mula = kotak.top + kotak.height;
  const had = mula + 2 * (TINGGI_LABEL + JARAK_LABEL);
  let atas = mula;
  for (let i = 0; i <= terpakai.length; i++) {
    if (atas > had || !dalamPandangMenegak(atas, vp)) return null;
    const c: Segi = { kiri, atas, lebar, tinggi: TINGGI_LABEL };
    const halang = terpakai.filter((t) => bertindih(c, t, JARAK_LABEL));
    if (halang.length === 0) return c;
    atas = Math.max(...halang.map((t) => t.atas + t.tinggi + JARAK_LABEL));
  }
  return null;
}
