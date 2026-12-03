// The Tempah seed for the demo reset script (`scripts/demo-set-semula.ts`): `semaiTempah` on the same `benih.json` as
// `src/benih/jalan.ts` (here restoring the template to its file first), without that file's process handling.
// Also names the two templates (the school and the haunted house).

import { type Db, skema, type TemplatDemo } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import dataBenih from "../../benih.json";
import dataRumahHantu from "../../benih-rumah-hantu.json";
import { type BenihTempah, type HasilSemaiTempah, semaiTempah, skemaBenihTempah } from "../benih/benih";
import { sumber, tempahan } from "../db/skema";
import { aplikasiTemplatTempah, kunciTemplatRumahHantu } from "./index";

const bacaBenih = () => skemaBenihTempah.parse(dataBenih);

/** The template organisation of Tempah (the organisation of its `benih.json`). */
export function templatTempah(): TemplatDemo {
  return { aplikasi: aplikasiTemplatTempah, slug: bacaBenih().organisasi };
}

const bacaBenihRumahHantu = () => skemaBenihTempah.parse(dataRumahHantu);

/**
 * The second template of Tempah: the haunted house, named by the demo button `hantu` (key `tempah-rumah-hantu`).
 * Its organisation is the `organisasi` of `benih-rumah-hantu.json`.
 */
export function templatRumahHantu(): TemplatDemo {
  return { aplikasi: kunciTemplatRumahHantu, slug: bacaBenihRumahHantu().organisasi };
}

/**
 * Re-seed a showcase organisation so its bookings sit on the next open days after `sekarang`.
 * `semaiTempah` skips a booking whose title already exists, so on a persistent organisation the old rows would stay on
 * their first dates. The organisation is reset nightly, so all its tempahan are deleted (not only the seed titles): a
 * booking made by a visitor cannot then clash with a re-seeded slot. Sumber and settings are kept.
 * A missing organisation is left to `semaiTempah`, which throws its usual message. Not for the template file: its
 * clones are shifted relative to the frozen seed instant.
 * The delete and the seed run one after the other: `semaiTempah` opens its own transactions.
 */
export async function semaiSemulaTempah(db: Db, data: BenihTempah, sekarang: Date): Promise<HasilSemaiTempah> {
  const org = (
    await db
      .select({ id: skema.organisasi.id })
      .from(skema.organisasi)
      .where(eq(skema.organisasi.slug, data.organisasi))
      .limit(1)
  )[0];
  if (org !== undefined) await db.delete(tempahan).where(eq(tempahan.organisasi_id, org.id));
  return semaiTempah(db, data, sekarang);
}

/**
 * Restore the template organisation of Tempah to its file, then seed it at `sekarang` (the frozen template instant).
 * `semaiTempah` only adds what is missing, so an edit would otherwise survive the nightly reset and every clone would
 * inherit it. In this order: delete all `tempahan` of the organisation; delete its `sumber` whose `nama_ms` is not in
 * the file (safe: no booking is left); set `nama_en`, `jenis`, `kapasiti` and `aktif = true` of the others back to the
 * file values, writing only the rows that differ; then `semaiTempah` adds the missing sumber and the bookings.
 * A missing organisation is left to `semaiTempah`, which throws its usual message. The steps run one after the other:
 * `semaiTempah` opens its own transactions. Not for the haunted house (`semaiSemulaTempah`).
 */
export async function pulihTemplatTempah(db: Db, data: BenihTempah, sekarang: Date): Promise<HasilSemaiTempah> {
  const org = (
    await db
      .select({ id: skema.organisasi.id })
      .from(skema.organisasi)
      .where(eq(skema.organisasi.slug, data.organisasi))
      .limit(1)
  )[0];
  if (org !== undefined) {
    await db.delete(tempahan).where(eq(tempahan.organisasi_id, org.id));
    const fail = new Map(data.sumber.map((s) => [s.namaMs, s]));
    const ada = await db.select().from(sumber).where(eq(sumber.organisasi_id, org.id));
    for (const baris of ada) {
      const s = fail.get(baris.nama_ms);
      if (s === undefined) {
        await db.delete(sumber).where(and(eq(sumber.organisasi_id, org.id), eq(sumber.id, baris.id)));
        continue;
      }
      const kapasiti = s.kapasiti ?? null;
      if (
        baris.nama_en === s.namaEn &&
        baris.jenis === s.jenis &&
        baris.kapasiti === kapasiti &&
        baris.aktif === true
      ) {
        continue;
      }
      await db
        .update(sumber)
        .set({ nama_en: s.namaEn, jenis: s.jenis, kapasiti, aktif: true, dikemas_kini_pada: sekarang.getTime() })
        .where(and(eq(sumber.organisasi_id, org.id), eq(sumber.id, baris.id)));
    }
  }
  return semaiTempah(db, data, sekarang);
}

/**
 * Run the idempotent Tempah seed for the demo reset (the teras seed must have run first).
 * - `saatTemplat` (epoch ms): the frozen instant of the template row; `benih.json` is restored to its file
 *   (`pulihTemplatTempah`) and seeded at it, so the clones (shifted relative to that anchor) stay consistent.
 * - `sekarang` (epoch ms): the reset instant; the haunted house is re-seeded at it with `semaiSemulaTempah`.
 */
export async function semaiTempahDemo(db: Db, saatTemplat: number, sekarang: number): Promise<void> {
  await pulihTemplatTempah(db, bacaBenih(), new Date(saatTemplat));
  await semaiSemulaTempah(db, bacaBenihRumahHantu(), new Date(sekarang));
}
