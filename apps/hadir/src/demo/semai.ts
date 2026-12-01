// The Hadir seed for the demo reset script (`scripts/demo-set-semula.ts`): the same `semaiHadir` call as
// `src/benih/jalan.ts`, on the same `benih.json`, without that file's process handling. Also names the template.
// The seed prints nothing and never returns a kod.

import { type Db, skema, type TemplatDemo } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import dataBenih from "../../benih.json";
import { type BenihHadir, semaiHadir, skemaBenihHadir } from "../benih/benih";
import { sesiHadir } from "../db/skema";
import { aplikasiTemplatHadir } from "./index";

const MS_SEMINIT = 60_000;

const bacaBenih = () => skemaBenihHadir.parse(dataBenih);

/** The template organisation of Hadir (the organisation of its `benih.json`). */
export function templatHadir(): TemplatDemo {
  return { aplikasi: aplikasiTemplatHadir, slug: bacaBenih().organisasi };
}

/**
 * Reopen the template sesi that the file lists as not closed (`ditutup: false`) but that the lazy close shut (J9). A sesi
 * is reopened only when it is `ditutup` and its planned end (`mula + panjang_minit × 60 000`) is after `saatTemplat`, the
 * instant the template was seeded: it was then still inside its planned length, so the close was only the lazy close of
 * an old template. One UPDATE of `status` and `tamat`; `mula` and every `kehadiran` row stay as they are. Returns how
 * many sesi were reopened; a second run returns 0 and writes nothing.
 */
export async function pulihTemplatHadir(db: Db, data: BenihHadir, saatTemplat: number): Promise<number> {
  const org = await db
    .select({ id: skema.organisasi.id })
    .from(skema.organisasi)
    .where(eq(skema.organisasi.slug, data.organisasi))
    .limit(1);
  const organisasiId = org[0]?.id;
  if (organisasiId === undefined) return 0;

  let dibuka = 0;
  for (const s of data.sesi.filter((x) => !x.ditutup)) {
    const [baris] = await db
      .select()
      .from(sesiHadir)
      .where(and(eq(sesiHadir.organisasi_id, organisasiId), eq(sesiHadir.tajuk, s.tajuk)))
      .limit(1);
    if (baris === undefined || baris.status !== "ditutup") continue;
    if (baris.mula + baris.panjang_minit * MS_SEMINIT <= saatTemplat) continue;
    const diubah = await db
      .update(sesiHadir)
      .set({ status: "dibuka", tamat: null })
      .where(
        and(eq(sesiHadir.id, baris.id), eq(sesiHadir.organisasi_id, organisasiId), eq(sesiHadir.status, "ditutup")),
      )
      .returning({ id: sesiHadir.id });
    dibuka += diubah.length;
  }
  return dibuka;
}

/**
 * Run the idempotent Hadir seed at `sekarang` (epoch ms), then reopen the template sesi that the lazy close shut
 * (`pulihTemplatHadir`, judged against `saatTemplat`, the `disemai_pada` of the template). The teras seed must have run first.
 */
export async function semaiHadirDemo(db: Db, saatTemplat: number, sekarang: number): Promise<void> {
  const data = bacaBenih();
  await semaiHadir(db, data, sekarang);
  await pulihTemplatHadir(db, data, saatTemplat);
}
