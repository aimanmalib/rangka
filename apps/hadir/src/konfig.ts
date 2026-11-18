import { muatKonfig, muatTetapanAuth } from "@rangka/aplikasi";
import konfigMentah from "../konfig.json" with { type: "json" };

export { hadTetapanHadir, tetapanHadirLalai } from "./tetapan/skema";

export const konfig = muatKonfig(konfigMentah);

/** Auth base URL used in development when `BETTER_AUTH_URL` is unset (schema and checks live in @rangka/aplikasi). */
export const tetapanAuth = muatTetapanAuth(konfig.tetapan.auth);
