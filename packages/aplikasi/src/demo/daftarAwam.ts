// Reader of the public sign-up switch (demo R6, R8). Free of next/*.
// The value comes from the demo settings (defaults file, then the app's `tetapan.tetapanDemo` override). It does NOT
// depend on the demo secret: a missing or short `RANGKA_DEMO_RAHSIA` switches the demo off (`hidup`), never sign-up.

import { type MasukanTetapanDemo, tetapanDemo } from "./tetapan";

/**
 * The settings are validated once, when this is called (at module load of the route, so a bad config fails loudly);
 * the returned function is what `pengendaliAuth` and `ciptaPelayan` call on every request. Without a konfig (laman,
 * which has no demo) the defaults apply: sign-up off.
 */
export function daftarAwamDari(konfig?: MasukanTetapanDemo["konfig"]): () => boolean {
  const { tetapan } = tetapanDemo({ konfig, env: {}, log: () => {} });
  return () => tetapan.daftarAwam;
}
