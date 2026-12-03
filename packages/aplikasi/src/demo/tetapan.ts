// Settings of the demo feature (demo R8). Free of next/*.
//
// Two blocks live in `demo.lalai.json`:
//   `demo` the default VALUES (the key an app may override with `tetapan.tetapanDemo` in its konfig.json; `demo.had` is the
//          rate limit: N starts per window of M minutes);
//   `had`  the BOUNDS of every number (min and maks), plus the longest slug and the shortest secret.
// The schema is built from the bounds, so no limit is a constant in code. An invalid file or override stops the app
// at load with a message that names the field. The secret is never part of the settings object.

import { cidrSah, panjangBase32, peranan } from "@rangka/teras";
import { z } from "zod";
import lalaiMentah from "../../demo.lalai.json" with { type: "json" };

/** Name of the environment variable that holds the key of the rate-limit hash. Infrastructure, not business config. */
export const namaRahsiaDemo = "RANGKA_DEMO_RAHSIA";

const skemaJulat = z
  .strictObject({ min: z.number().int().min(1), maks: z.number().int().min(1) })
  .refine((j) => j.min <= j.maks, { message: "min must not be above maks" });

const skemaHad = z.strictObject({
  umurJam: skemaJulat,
  awalanSlug: skemaJulat,
  panjangRawakByte: skemaJulat,
  panjangSlug: skemaJulat,
  permulaan: skemaJulat,
  tetingkapMinit: skemaJulat,
  bilTenanMaks: skemaJulat,
  rahsiaPanjangMin: z.number().int().min(1),
});

export type HadDemo = z.infer<typeof skemaHad>;

// Host name shape of the e-mail domain of demo users: lowercase labels of a-z, 0-9 and inner hyphens, at least two labels.
// The length limits (63 per label, 253 in all) are the DNS limits, not business values.
const polaDomainEmel = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const mesejDomainEmel = "must be a lowercase host name of at least two labels, like demo.invalid";
type JulatDemo = z.infer<typeof skemaJulat>;

function nombor(j: JulatDemo) {
  const mesej = `must be a whole number from ${j.min} to ${j.maks}`;
  return z.number(mesej).int(mesej).min(j.min, mesej).max(j.maks, mesej);
}

/** Settings schema built from the bounds in the defaults file (tests may pass their own bounds). */
export function binaSkemaTetapanDemo(had: HadDemo) {
  const butang = z.strictObject({
    kunci: z.string().regex(/^[a-z0-9-]+$/, "must use only a-z, 0-9 and -"),
    // Key of the template this button copies (its `demo_templat` row). Absent: the app's own template.
    templat: z
      .string()
      .regex(/^[a-z0-9-]+$/, "must use only a-z, 0-9 and -")
      .optional(),
    peranan: z.enum(peranan, "must be a skeleton role"),
    label: z.string().min(1, "must be a message key"),
  });
  const mesejAwalan = `must be ${had.awalanSlug.min} to ${had.awalanSlug.maks} characters of a-z, 0-9 and -, not starting with -`;
  return z
    .strictObject({
      hidup: z.boolean(),
      umurJam: nombor(had.umurJam),
      awalanSlug: z
        .string(mesejAwalan)
        .min(had.awalanSlug.min, mesejAwalan)
        .max(had.awalanSlug.maks, mesejAwalan)
        .regex(/^[a-z0-9][a-z0-9-]*$/, mesejAwalan),
      panjangRawakByte: nombor(had.panjangRawakByte),
      domainEmel: z.string(mesejDomainEmel).max(253, mesejDomainEmel).regex(polaDomainEmel, mesejDomainEmel),
      had: z.strictObject({ permulaan: nombor(had.permulaan), tetingkapMinit: nombor(had.tetingkapMinit) }),
      bilTenanMaks: nombor(had.bilTenanMaks),
      proksiDipercayai: z.array(
        z.string().refine(cidrSah, { message: "must be an address range like 10.0.0.0/8 or 2606:4700::/32" }),
      ),
      butang: z.array(butang),
      daftarAwam: z.boolean(),
    })
    .superRefine((t, ctx) => {
      const panjangSlug = t.awalanSlug.length + panjangBase32(t.panjangRawakByte);
      if (panjangSlug < had.panjangSlug.min || panjangSlug > had.panjangSlug.maks) {
        ctx.addIssue({
          code: "custom",
          path: ["awalanSlug"],
          message: `prefix and random part make a slug of ${panjangSlug} characters, allowed ${had.panjangSlug.min} to ${had.panjangSlug.maks}`,
        });
      }
      if (t.hidup && t.butang.length === 0) {
        ctx.addIssue({ code: "custom", path: ["butang"], message: "must not be empty while hidup is true" });
      }
      const kunci = new Set<string>();
      for (const [i, b] of t.butang.entries()) {
        if (kunci.has(b.kunci)) {
          ctx.addIssue({ code: "custom", path: ["butang", i, "kunci"], message: `duplicate button key ${b.kunci}` });
        }
        kunci.add(b.kunci);
      }
    });
}

export type TetapanDemo = z.infer<ReturnType<typeof binaSkemaTetapanDemo>>;
export type ButangDemo = TetapanDemo["butang"][number];

function namaMedan(awalan: string, isu: z.core.$ZodIssue | undefined): string {
  const jalan = isu?.path.map(String).join(".") ?? "";
  return [awalan, jalan].filter((s) => s !== "").join(".") || "(root)";
}

/** Validate the raw defaults file; throws a message that names the file and the field. */
export function muatLalaiDemo(mentah: unknown): { lalai: TetapanDemo; had: HadDemo } {
  const fail = z.strictObject({ demo: z.unknown(), had: skemaHad }).safeParse(mentah);
  if (!fail.success) {
    const isu = fail.error.issues[0];
    throw new Error(`demo.lalai.json: ${namaMedan("", isu)}: ${isu?.message ?? "invalid"}`);
  }
  const nilai = binaSkemaTetapanDemo(fail.data.had).safeParse(fail.data.demo);
  if (!nilai.success) {
    const isu = nilai.error.issues[0];
    throw new Error(`demo.lalai.json: ${namaMedan("demo", isu)}: ${isu?.message ?? "invalid"}`);
  }
  return { lalai: nilai.data, had: fail.data.had };
}

const { lalai: lalaiDemo, had: hadDemo } = muatLalaiDemo(lalaiMentah);

/** The validated defaults and the bounds of `demo.lalai.json`. */
export const tetapanDemoLalai: TetapanDemo = lalaiDemo;
export const hadDemoLalai: HadDemo = hadDemo;

function adalahObjek(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Defaults with the (partial) override laid over them. `had` merges key by key; every other key, lists included, replaces. */
function gabungDemo(lalai: TetapanDemo, ganti: unknown): unknown {
  if (ganti === undefined) return lalai;
  if (!adalahObjek(ganti)) throw new Error("konfig.json: tetapan.tetapanDemo: must be an object");
  const { had: hadGanti, ...lain } = ganti;
  if (hadGanti !== undefined && !adalahObjek(hadGanti)) {
    throw new Error("konfig.json: tetapan.tetapanDemo.had: must be an object");
  }
  return { ...lalai, ...lain, had: { ...lalai.had, ...(hadGanti ?? {}) } };
}

export interface MasukanTetapanDemo {
  /** The app's parsed konfig.json; its `tetapan.tetapanDemo` block (optional, partial) overrides the defaults. */
  konfig?: { tetapan: Record<string, unknown> } | undefined;
  /** Environment (pass `process.env`). Only `RANGKA_DEMO_RAHSIA` is read. */
  env: Readonly<Record<string, string | undefined>>;
  /** Receives one line when the demo is switched off because the secret is missing or short. Never the value. */
  log: (baris: string) => void;
}

export interface HasilTetapanDemo {
  tetapan: TetapanDemo;
  /** The key of the rate-limit hash. `null` when the demo is off. Kept out of `tetapan` so printing the settings is safe. */
  rahsia: string | null;
}

/**
 * Load the demo settings: defaults, then the app override, validated against the bounds of the defaults file.
 * Throws an `Error` that names the field when the result is invalid. While `hidup` is true a missing secret
 * or one shorter than the minimum switches the demo off (`hidup: false`) and calls `log` once.
 */
export function tetapanDemo(masukan: MasukanTetapanDemo): HasilTetapanDemo {
  const { konfig, env, log } = masukan;
  const gabung = gabungDemo(tetapanDemoLalai, konfig?.tetapan.tetapanDemo);
  const hasil = binaSkemaTetapanDemo(hadDemoLalai).safeParse(gabung);
  if (!hasil.success) {
    const isu = hasil.error.issues[0];
    throw new Error(`konfig.json: ${namaMedan("tetapanDemo", isu)}: ${isu?.message ?? "invalid"}`);
  }
  const tetapan = hasil.data;
  if (!tetapan.hidup) return { tetapan, rahsia: null };

  const rahsia = env[namaRahsiaDemo];
  if (rahsia === undefined || rahsia.trim().length < hadDemoLalai.rahsiaPanjangMin) {
    log(`demo is off: ${namaRahsiaDemo} is missing or shorter than ${hadDemoLalai.rahsiaPanjangMin} characters`);
    return { tetapan: { ...tetapan, hidup: false }, rahsia: null };
  }
  return { tetapan, rahsia };
}
