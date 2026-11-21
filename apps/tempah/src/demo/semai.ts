// The Tempah seed for the demo reset script (`scripts/demo-set-semula.ts`): the same `semaiTempah` call as
// `src/benih/jalan.ts`, on the same `benih.json`, without that file's process handling. Also names the template.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Db, TemplatDemo } from "@rangka/teras/pelayan";
import { semaiTempah, skemaBenihTempah } from "../benih/benih";
import { aplikasiTemplatTempah } from "./index";

const FAIL_BENIH = fileURLToPath(new URL("../../benih.json", import.meta.url));

const bacaBenih = () => skemaBenihTempah.parse(JSON.parse(readFileSync(FAIL_BENIH, "utf-8")));

/** The template organisation of Tempah (the organisation of its `benih.json`). */
export function templatTempah(): TemplatDemo {
  return { aplikasi: aplikasiTemplatTempah, slug: bacaBenih().organisasi };
}

/** Run the idempotent Tempah seed at `sekarang` (epoch ms). The teras seed must have run first. */
export async function semaiTempahDemo(db: Db, sekarang: number): Promise<void> {
  await semaiTempah(db, bacaBenih(), new Date(sekarang));
}
