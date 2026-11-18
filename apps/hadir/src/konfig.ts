import { muatKonfig, muatTetapanAuth } from "@rangka/aplikasi";
import { z } from "zod";
import konfigMentah from "../konfig.json" with { type: "json" };

export { hadTetapanHadir, tetapanHadirLalai } from "./tetapan/skema";

export const konfig = muatKonfig(konfigMentah);

/** Limits of the forms. The title length is a form limit, not an attendance rule, so it lives in config, not in code. */
const skemaBorang = z.object({
  panjangTajukMaks: z.number().int().min(1).max(500),
});

/** Parsed when this module loads, so a bad `tetapan.borang` fails loudly. */
export const tetapanBorang = skemaBorang.parse(konfig.tetapan.borang);

/** Auth base URL used in development when `BETTER_AUTH_URL` is unset (schema and checks live in @rangka/aplikasi). */
export const tetapanAuth = muatTetapanAuth(konfig.tetapan.auth);
