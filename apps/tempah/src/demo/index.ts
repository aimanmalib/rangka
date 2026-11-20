// Registration of Tempah in the demo clone (demo R2). `src/lib/pelayan.ts` re-exports `demoTempah` as `demoAplikasi`.

import type { BahagianDemoAplikasi } from "@rangka/teras/pelayan";
import { klonTempah } from "./klon";
import { padamTempah } from "./padam";

/** Value of `demo_templat.aplikasi` and `demo_organisasi.aplikasi` for Tempah. */
export const aplikasiTemplatTempah = "tempah";

export const demoTempah: BahagianDemoAplikasi = {
  aplikasi: aplikasiTemplatTempah,
  klon: async (tx, ctx) => {
    await klonTempah(tx, ctx);
  },
  padam: padamTempah,
};
