// Tempah settings schema (R3). Every message is a `ralat.tempah.*` key, never display text.
// Defaults come from `konfig.json` → `tetapan.tempah` (the one defaults file) and are parsed at load, so a bad file fails loudly.

import { z } from "zod";
import konfigMentah from "../../konfig.json" with { type: "json" };

/** Every error key this schema can produce. Each exists in both `mesej` files. */
export const kunciRalatTetapan = {
  umum: "ralat.tempah.tetapan.umum",
  panjangSlot: "ralat.tempah.tetapan.panjangSlot",
  panjangMaks: "ralat.tempah.tetapan.panjangMaks",
  hariKeHadapan: "ralat.tempah.tetapan.hariKeHadapan",
  perluKelulusan: "ralat.tempah.tetapan.perluKelulusan",
  jenis: "ralat.tempah.tetapan.jenis",
} as const;

const k = kunciRalatTetapan;

// Whole numbers are limited to the safe-integer range: beyond it the modulo checks below stop being exact.
const bulat = (kunci: string) => z.number({ error: kunci }).refine((v) => Number.isSafeInteger(v), { error: kunci });

const labelTidakKosong = z.string({ error: k.jenis }).refine((v) => v.trim().length > 0, { error: k.jenis });

const skemaJenis = z.object(
  {
    kunci: z.string({ error: k.jenis }).regex(/^[a-z0-9-]+$/, { error: k.jenis }),
    label: z.object({ ms: labelTidakKosong, en: labelTidakKosong }, { error: k.jenis }),
  },
  { error: k.jenis },
);

export const skemaTetapanTempah = z
  .object(
    {
      // Divides 60 (10, 15, 30, 60 …) or is a multiple of 60 (120, 180 …).
      panjangSlotMinit: bulat(k.panjangSlot).refine((v) => v > 0 && (60 % v === 0 || v % 60 === 0), {
        error: k.panjangSlot,
      }),
      panjangMaksMinit: bulat(k.panjangMaks).refine((v) => v > 0, { error: k.panjangMaks }),
      hariKeHadapan: bulat(k.hariKeHadapan).refine((v) => v >= 0, { error: k.hariKeHadapan }),
      perluKelulusan: z.boolean({ error: k.perluKelulusan }),
      jenisSumber: z
        .array(skemaJenis, { error: k.jenis })
        .min(1, { error: k.jenis })
        .refine((senarai) => new Set(senarai.map((j) => j.kunci)).size === senarai.length, { error: k.jenis }),
    },
    { error: k.umum },
  )
  // Cross-field rule: the maximum length is a whole number of slots.
  .superRefine((nilai, ctx) => {
    const slot = nilai.panjangSlotMinit;
    if (!(slot > 0) || !(nilai.panjangMaksMinit > 0)) return;
    if (nilai.panjangMaksMinit % slot !== 0) {
      ctx.addIssue({ code: "custom", message: k.panjangMaks, path: ["panjangMaksMinit"] });
    }
  });

export type TetapanTempah = z.infer<typeof skemaTetapanTempah>;

/** Defaults for a new organisation, read from `konfig.json`. Parsing fails loudly if the file is wrong. */
export const tetapanTempahLalai: TetapanTempah = skemaTetapanTempah.parse(konfigMentah.tetapan.tempah);
