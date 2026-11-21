// susun.ts: daripada elemen berpenanda kepada bingkai ukur dan label. Tulen: DOM diwakili oleh `SumberKotak`.
// From marked elements to measuring frames and labels. Pure: the DOM is represented by `SumberKotak`.

import { JARAK_TEPI, type Kotak, letakLabel, type Pandang, type Segi } from "./letak";
import type { GayaLabel } from "./warna";

/** Satu elemen [data-rangka] yang dibaca dari halaman. / One [data-rangka] element read from the page. */
export interface SumberKotak {
  kunci: string;
  rect: Kotak;
  /** Permukaan di belakang elemen gelap (cth bar --papan). / The surface behind the element is dark. */
  permukaanGelap: boolean;
}

/** Label yang sudah diletak. / A placed label. */
export interface ItemLabel extends Segi {
  teks: string;
  gaya: GayaLabel;
}

export interface ItemLapisan {
  id: string;
  /** Kunci kawasan (nilai `data-rangka`); dilukis sebagai `data-xray-kunci` supaya ujian pelayar boleh memadankan bingkai dan label. / Region key, drawn as `data-xray-kunci` so a browser test can match frames and labels. */
  kunci: string;
  /** Atribut `d` bagi bingkai. / The `d` attribute of the frame. */
  jalur: string;
  /** null: tiada ruang bebas, bingkai sahaja. / null: no free room, frame only. */
  label: ItemLabel | null;
}

/** Panjang tanda hujung (px) pada setiap sudut: garisan silang pendek seperti garis ukur lukisan pelan. */
const TANDA = 4;
/** Lebar tambahan label di luar teks: padding 6 px dan sempadan 1 px, kiri dan kanan. */
export const RUANG_LABEL = 14;

/**
 * Bingkai: empat garis 1 px sepanjang tepi kotak, dan di setiap sudut tanda hujung 8 px mendatar dan menegak.
 * Koordinat dibulatkan ke separuh piksel supaya garis 1 px tajam.
 */
export function jalurBingkai(k: Kotak): string {
  const x1 = Math.round(k.left) + 0.5;
  const y1 = Math.round(k.top) + 0.5;
  const x2 = Math.max(x1, Math.round(k.left + k.width) - 0.5);
  const y2 = Math.max(y1, Math.round(k.top + k.height) - 0.5);
  const tepi = `M${x1} ${y1}H${x2}M${x1} ${y2}H${x2}M${x1} ${y1}V${y2}M${x2} ${y1}V${y2}`;
  const sudut: ReadonlyArray<readonly [number, number]> = [
    [x1, y1],
    [x2, y1],
    [x1, y2],
    [x2, y2],
  ];
  const tanda = sudut.map(([x, y]) => `M${x - TANDA} ${y}H${x + TANDA}M${x} ${y - TANDA}V${y + TANDA}`).join("");
  return tepi + tanda;
}

/** Hanya elemen yang bersaiz dan bersilang dengan viewport. / Only elements with a size that intersect the viewport. */
export function kotakTampak(sumber: readonly SumberKotak[], vp: Pandang): SumberKotak[] {
  return sumber.filter(({ rect: r }) => {
    const ukuranAda = r.width > 0 && r.height > 0;
    const dalamPandang = r.left + r.width > 0 && r.top + r.height > 0 && r.left < vp.lebar && r.top < vp.tinggi;
    return ukuranAda && dalamPandang;
  });
}

export interface BahanSusun {
  sumber: readonly SumberKotak[];
  vp: Pandang;
  /** Label penuh bagi satu kunci kawasan dan versi yang lebih pendek, paling panjang dahulu. / Full label and shorter versions, longest first. */
  varianUntuk: (kunci: string) => readonly string[];
  /** Label pendek bagi ulangan kawasan yang sama. / Short label for repeats. */
  pendekUntuk: (kunci: string) => string;
  /** Lebar teks dalam px. / Text width in px. */
  ukurLebar: (teks: string) => number;
  gayaUntuk: (permukaanGelap: boolean) => GayaLabel;
  /** Kotak ringkasan (tetap di skrin) yang tidak boleh ditindih label; null bila tiada. / The summary rect labels must avoid. */
  ringkasan: Segi | null;
}

/**
 * Susun mengikut urutan dokumen. Label penuh dipakai sekali bagi setiap kunci (oleh contoh pertama yang berjaya diletak);
 * contoh lain mendapat "rangka · nama" jika muat tanpa bertindih, jika tidak bingkai sahaja.
 * Versi label lebih pendek hanya dipakai bila yang lebih panjang lebih lebar daripada viewport (buang kredit, kemudian spec),
 * atau bila tiada kedudukan bebas untuk yang lebih panjang.
 */
export function susunLapisan(bahan: BahanSusun): ItemLapisan[] {
  const { sumber, vp, varianUntuk, pendekUntuk, ukurLebar, gayaUntuk, ringkasan } = bahan;
  const terpakai: Segi[] = ringkasan === null ? [] : [ringkasan];
  const sudahPenuh = new Set<string>();
  const lebarMaks = vp.lebar - 2 * JARAK_TEPI;

  const tampak = kotakTampak(sumber, vp);
  return tampak.map((s, i) => {
    // Bingkai kawasan lain (bukan milik label ini). / Frames of the other regions, not this label's own.
    const lain = tampak.filter((_, j) => j !== i).map((t) => t.rect);
    const calon = sudahPenuh.has(s.kunci) ? [pendekUntuk(s.kunci)] : [...varianUntuk(s.kunci)];
    // Lompat versi yang lebih lebar daripada viewport selagi ada yang lebih pendek. / Skip versions wider than the viewport.
    let mula = 0;
    while (mula < calon.length - 1 && ukurLebar(calon[mula] ?? "") + RUANG_LABEL > lebarMaks) mula++;

    let label: ItemLabel | null = null;
    for (const teks of calon.slice(mula)) {
      const letak = letakLabel(s.rect, ukurLebar(teks) + RUANG_LABEL, vp, terpakai, lain);
      if (letak === null) continue;
      terpakai.push(letak);
      label = { teks, ...letak, gaya: gayaUntuk(s.permukaanGelap) };
      sudahPenuh.add(s.kunci);
      break;
    }
    return { id: `${s.kunci}-${i}`, kunci: s.kunci, jalur: jalurBingkai(s.rect), label };
  });
}

/** Kunci perbandingan: elak render semula bila tiada apa berubah. / Comparison key: skip a re-render when nothing changed. */
export function tandaTangan(item: readonly ItemLapisan[]): string {
  return item
    .map((i) => {
      const l = i.label;
      const label = l === null ? "-" : `${l.teks}|${l.kiri}|${l.atas}|${l.lebar}|${l.gaya}`;
      return `${i.id}|${i.jalur}|${label}`;
    })
    .join("\n");
}
