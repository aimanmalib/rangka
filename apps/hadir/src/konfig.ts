import { muatKonfig, muatNavigasiKonfig, muatTetapanAuth, muatTetapanQr } from "@rangka/aplikasi";
import { jenisTempoh } from "@rangka/teras";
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

/** Limits of the forms. Lengths and counts here are form limits, not attendance rules, so they live in config, not in code. */
const skemaBorang = z.object({
  panjangTajukMaks: z.number().int().min(1).max(500),
  /** Longest label of a sesi type, per language, on the settings screen. */
  panjangLabelJenisMaks: z.number().int().min(1).max(200),
  /** Most sesi types one organisation may list. */
  bilJenisMaks: z.number().int().min(1).max(100),
});

/** Parsed when this module loads, so a bad `tetapan.borang` fails loudly. */
export const tetapanBorang = skemaBorang.parse(konfig.tetapan.borang);

/** Limits of the lists: the most sesi the sesi list loads, and the most rows "my attendance" shows (newest first). */
const skemaSenarai = z.object({
  hadSesi: z.number().int().min(1).max(1000),
  hadSaya: z.number().int().min(1).max(1000),
});

export const tetapanSenarai = skemaSenarai.parse(konfig.tetapan.senarai);

/** Report (R13): the weekday a week starts on (ISO, 1 = Monday), the period shown first, and the most sesi one report lists. */
const skemaLaporan = z.object({
  mulaMinggu: z.number().int().min(1).max(7),
  tempohLalai: z.enum(jenisTempoh),
  hadSesi: z.number().int().min(1).max(5000),
});

export const tetapanLaporan = skemaLaporan.parse(konfig.tetapan.laporan);

/** QR of the projector page (R9): error correction and quiet zone. The schema is shared with Tempah. */
export const tetapanQr = muatTetapanQr(konfig.tetapan.qr);

/** Projector page: how often the countdown and bar are redrawn in the browser, in ms (display only; polling follows the setting). */
const skemaPaparan = z.object({
  segarMs: z.number().int().min(50).max(1000),
});

export const tetapanPaparan = skemaPaparan.parse(konfig.tetapan.paparan);

/** Check-in form: how often the lockout countdown is redrawn in the browser, in ms (display only). */
const skemaDaftar = z.object({
  segarKunciMs: z.number().int().min(50).max(1000),
});

export const tetapanDaftar = skemaDaftar.parse(konfig.tetapan.daftar);

/** Auth base URL used in development when `BETTER_AUTH_URL` is unset (schema and checks live in @rangka/aplikasi). */
export const tetapanAuth = muatTetapanAuth(konfig.tetapan.auth);
