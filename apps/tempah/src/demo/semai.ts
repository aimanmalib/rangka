// The Tempah seed for the demo reset script (`scripts/demo-set-semula.ts`): the same `semaiTempah` call as
// `src/benih/jalan.ts`, on the same `benih.json`, without that file's process handling. Also names the template.

import type { Db, TemplatDemo } from "@rangka/teras/pelayan";
import dataBenih from "../../benih.json";
import dataRumahHantu from "../../benih-rumah-hantu.json";
import { semaiTempah, skemaBenihTempah } from "../benih/benih";
import { aplikasiTemplatTempah } from "./index";

const bacaBenih = () => skemaBenihTempah.parse(dataBenih);

/** The template organisation of Tempah (the organisation of its `benih.json`). */
export function templatTempah(): TemplatDemo {
  return { aplikasi: aplikasiTemplatTempah, slug: bacaBenih().organisasi };
}

/** Run the idempotent Tempah seed at `sekarang` (epoch ms): the template file, then the haunted house. The teras seed must have run first. */
export async function semaiTempahDemo(db: Db, sekarang: number): Promise<void> {
  const masa = new Date(sekarang);
  await semaiTempah(db, bacaBenih(), masa);
  await semaiTempah(db, skemaBenihTempah.parse(dataRumahHantu), masa);
}
