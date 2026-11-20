// Hadir settings schema (R3). Every message is a `ralat.hadir.tetapan.*` key, never display text.
// Defaults and bounds come from `konfig.json` (`tetapan.hadir`, `tetapan.hadirHad`) and are parsed at load, so a bad file fails loudly.

import { peranan } from "@rangka/teras";
import { z } from "zod";
import konfigMentah from "../../konfig.json" with { type: "json" };

/** Every error key of the settings. The keys are added to both `mesej` files in task 13. */
export const kunciRalatTetapanHadir = {
  umum: "ralat.hadir.tetapan.umum",
  panjangKod: "ralat.hadir.tetapan.panjangKod",
  saatPutaran: "ralat.hadir.tetapan.saatPutaran",
  grace: "ralat.hadir.tetapan.grace",
  hadSalah: "ralat.hadir.tetapan.hadSalah",
  saatKunci: "ralat.hadir.tetapan.saatKunci",
  lewatMinit: "ralat.hadir.tetapan.lewatMinit",
  panjangSesi: "ralat.hadir.tetapan.panjangSesi",
  jenis: "ralat.hadir.tetapan.jenis",
  jenisDiguna: "ralat.hadir.tetapan.jenisDiguna",
  peranan: "ralat.hadir.tetapan.peranan",
  saatDenyut: "ralat.hadir.tetapan.saatDenyut",
  hariTandaManual: "ralat.hadir.tetapan.hariTandaManual",
  /** Form limits of the settings screen (`tetapan.borang` in the config); the limit travels as `{had}`. */
  jenisBanyak: "ralat.hadir.tetapan.jenisBanyak",
  labelPanjang: "ralat.hadir.tetapan.labelPanjang",
  labelKosong: "ralat.hadir.tetapan.labelKosong",
} as const;

const k = kunciRalatTetapanHadir;

/** Settings that are whole numbers, each with its own `[min, maks]` from the config. Grace is 0 or 1 and has no bounds. */
export const kunciAngkaHadir = [
  "panjangKod",
  "saatPutaran",
  "hadSalah",
  "saatKunci",
  "lewatMinit",
  "panjangSesiMinit",
  "saatDenyut",
  "hariTandaManual",
] as const;
type KunciAngka = (typeof kunciAngkaHadir)[number];

/** Lowest value allowed whatever the bounds say: 1 for counts and lengths, 0 for the late threshold and manual-mark days. */
const bawah: Record<KunciAngka, number> = {
  panjangKod: 1,
  saatPutaran: 1,
  hadSalah: 1,
  saatKunci: 1,
  lewatMinit: 0,
  panjangSesiMinit: 1,
  saatDenyut: 1,
  hariTandaManual: 0,
};

const kunciUntuk: Record<KunciAngka, string> = {
  panjangKod: k.panjangKod,
  saatPutaran: k.saatPutaran,
  hadSalah: k.hadSalah,
  saatKunci: k.saatKunci,
  lewatMinit: k.lewatMinit,
  panjangSesiMinit: k.panjangSesi,
  saatDenyut: k.saatDenyut,
  hariTandaManual: k.hariTandaManual,
};

const bulatSelamat = z.number().refine((v) => Number.isSafeInteger(v));
const skemaJulat = z
  .object({ min: bulatSelamat, maks: bulatSelamat })
  .refine((j) => j.min <= j.maks, { error: "min must not exceed maks" });

/** `randomInt` of `node:crypto` draws from a range of at most 2^48 values, so `10 ** panjangKod.maks` must fit. */
const julatRandomInt = 2 ** 48;

/** The bounds object of `konfig.json`. */
export const skemaHadTetapanHadir = z
  .object(Object.fromEntries(kunciAngkaHadir.map((n) => [n, skemaJulat])) as Record<KunciAngka, typeof skemaJulat>)
  .refine((h) => 10 ** h.panjangKod.maks <= julatRandomInt, { error: "10 ** panjangKod.maks must not exceed 2 ** 48" });

export type HadTetapanHadir = z.infer<typeof skemaHadTetapanHadir>;

const labelTidakKosong = z.string({ error: k.jenis }).refine((v) => v.trim().length > 0, { error: k.jenis });

const skemaJenis = z.object(
  {
    kunci: z.string({ error: k.jenis }).regex(/^[a-z0-9-]+$/, { error: k.jenis }),
    label: z.object({ ms: labelTidakKosong, en: labelTidakKosong }, { error: k.jenis }),
  },
  { error: k.jenis },
);

const tidakBerulang = (senarai: readonly unknown[]) => new Set(senarai).size === senarai.length;

/** The settings schema for the given bounds. The app uses the config bounds; tests pass generated ones. */
export function binaSkemaTetapanHadir(had: HadTetapanHadir) {
  const angka = (n: KunciAngka) =>
    z
      .number({ error: kunciUntuk[n] })
      .refine((v) => Number.isSafeInteger(v) && v >= Math.max(had[n].min, bawah[n]) && v <= had[n].maks, {
        error: kunciUntuk[n],
      });

  return z.object(
    {
      panjangKod: angka("panjangKod"),
      saatPutaran: angka("saatPutaran"),
      grace: z.union([z.literal(0), z.literal(1)], { error: k.grace }),
      hadSalah: angka("hadSalah"),
      saatKunci: angka("saatKunci"),
      lewatMinit: angka("lewatMinit"),
      panjangSesiMinit: angka("panjangSesiMinit"),
      jenisSesi: z
        .array(skemaJenis, { error: k.jenis })
        .min(1, { error: k.jenis })
        .refine((l) => tidakBerulang(l.map((j) => j.kunci)), { error: k.jenis }),
      peranJangkaan: z
        .array(z.enum(peranan, { error: k.peranan }), { error: k.peranan })
        .min(1, { error: k.peranan })
        .refine(tidakBerulang, { error: k.peranan }),
      saatDenyut: angka("saatDenyut"),
      hariTandaManual: angka("hariTandaManual"),
    },
    { error: k.umum },
  );
}

export type TetapanHadir = z.infer<ReturnType<typeof binaSkemaTetapanHadir>>;

/** Bounds from `konfig.json`; throws at load when a bound is wrong. */
export const hadTetapanHadir: HadTetapanHadir = skemaHadTetapanHadir.parse(konfigMentah.tetapan.hadirHad);

export const skemaTetapanHadir = binaSkemaTetapanHadir(hadTetapanHadir);

/** Defaults for a new organisation, parsed against the bounds; throws at load when the file is wrong. */
export const tetapanHadirLalai: TetapanHadir = skemaTetapanHadir.parse(konfigMentah.tetapan.hadir);
