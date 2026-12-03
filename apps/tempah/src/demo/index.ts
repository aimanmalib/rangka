// Registration of Tempah in the demo clone (demo R2, R12). `src/lib/pelayan.ts` re-exports `demoTempah` as `demoAplikasi`.

import type { BahagianDemoAplikasi } from "@rangka/teras/pelayan";
import { klonTempah } from "./klon";
import { padamTempah } from "./padam";

/** Value of `demo_templat.aplikasi` and `demo_organisasi.aplikasi` for Tempah (the key of its default template). */
export const aplikasiTemplatTempah = "tempah";

/** Template key of the haunted house: the `templat` of the demo button that names it (`konfig.json`). */
export const kunciTemplatRumahHantu = "tempah-rumah-hantu";

export const demoTempah: BahagianDemoAplikasi = {
  aplikasi: aplikasiTemplatTempah,
  templat: [kunciTemplatRumahHantu],
  klon: async (tx, ctx) => {
    await klonTempah(tx, ctx);
  },
  padam: padamTempah,
};
