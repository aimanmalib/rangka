import { muatKonfig, muatNavigasiKonfig, muatTetapanAuth } from "@rangka/aplikasi";
import { z } from "zod";
import konfigMentah from "../konfig.json" with { type: "json" };
import { type ItemNavigasi, kunciPerlu } from "./domain/navigasi";

export { hadTetapanHadir, tetapanHadirLalai } from "./tetapan/skema";

export const konfig = muatKonfig(konfigMentah);

/** Navigation items (shell bottom bar and left rail). Validated when this module loads; a bad entry fails loudly. */
export function muatNavigasi(mentah: unknown): ItemNavigasi[] {
  return muatNavigasiKonfig(mentah, kunciPerlu);
}

export const tetapanNavigasi = muatNavigasi(konfig.tetapan.navigasi);

/** Limits of the forms. The title length is a form limit, not an attendance rule, so it lives in config, not in code. */
const skemaBorang = z.object({
  panjangTajukMaks: z.number().int().min(1).max(500),
});

/** Parsed when this module loads, so a bad `tetapan.borang` fails loudly. */
export const tetapanBorang = skemaBorang.parse(konfig.tetapan.borang);

/** Limits of the lists: the most sesi the sesi list loads (newest first). Parsed when this module loads. */
const skemaSenarai = z.object({
  hadSesi: z.number().int().min(1).max(1000),
});

export const tetapanSenarai = skemaSenarai.parse(konfig.tetapan.senarai);

/** Auth base URL used in development when `BETTER_AUTH_URL` is unset (schema and checks live in @rangka/aplikasi). */
export const tetapanAuth = muatTetapanAuth(konfig.tetapan.auth);
