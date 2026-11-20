// Registration of Hadir in the demo clone (demo R2). `src/lib/pelayan.ts` re-exports `demoHadir` as `demoAplikasi`.

import type { BahagianDemoAplikasi } from "@rangka/teras/pelayan";
import { klonHadir } from "./klon";
import { padamHadir } from "./padam";

/** Value of `demo_templat.aplikasi` and `demo_organisasi.aplikasi` for Hadir. */
export const aplikasiTemplatHadir = "hadir";

export const demoHadir: BahagianDemoAplikasi = {
  aplikasi: aplikasiTemplatHadir,
  klon: async (tx, ctx) => {
    await klonHadir(tx, ctx);
  },
  padam: padamHadir,
};
