// The Hadir seed for the demo reset script (`scripts/demo-set-semula.ts`): the same `semaiHadir` call as
// `src/benih/jalan.ts`, on the same `benih.json`, without that file's process handling. Also names the template.
// The seed prints nothing and never returns a kod.

import type { Db, TemplatDemo } from "@rangka/teras/pelayan";
import dataBenih from "../../benih.json";
import { semaiHadir, skemaBenihHadir } from "../benih/benih";
import { aplikasiTemplatHadir } from "./index";

const bacaBenih = () => skemaBenihHadir.parse(dataBenih);

/** The template organisation of Hadir (the organisation of its `benih.json`). */
export function templatHadir(): TemplatDemo {
  return { aplikasi: aplikasiTemplatHadir, slug: bacaBenih().organisasi };
}

/** Run the idempotent Hadir seed at `sekarang` (epoch ms). The teras seed must have run first. */
export async function semaiHadirDemo(db: Db, sekarang: number): Promise<void> {
  await semaiHadir(db, bacaBenih(), sekarang);
}
