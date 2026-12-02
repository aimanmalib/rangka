import { muatKonfig } from "@rangka/aplikasi";
import konfigMentah from "../konfig.json" with { type: "json" };

export const konfig = muatKonfig(konfigMentah);

/**
 * Loan settings (`tetapan.pinjaman`): the default period and the longest allowed, in days,
 * and the most units one loan may take.
 */
export interface TetapanPinjaman {
  readonly hariLalai: number;
  readonly hariMaks: number;
  readonly unitMaks: number;
}

/** Typed `tetapan.pinjaman` from `konfig.json` (the file is the single source; nothing is hard-coded here). */
export const tetapanPinjaman: TetapanPinjaman = konfigMentah.tetapan.pinjaman;
