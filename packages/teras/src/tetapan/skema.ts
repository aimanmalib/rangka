import { z } from "zod";
import lalaiJson from "../../tetapan.lalai.json" with { type: "json" };

// ---------------------------------------------------------------------------
// Day keys (Isnin…Ahad)
// ---------------------------------------------------------------------------

export const hariMinggu = ["isn", "sel", "rab", "kha", "jum", "sab", "aha"] as const satisfies readonly string[];

export type HariMinggu = (typeof hariMinggu)[number];

// ---------------------------------------------------------------------------
// Valid IANA time zones (resolved once at module load)
// ---------------------------------------------------------------------------

const zonaWaktuSah = new Set<string>(["UTC", ...Intl.supportedValuesOf("timeZone")]);

// ---------------------------------------------------------------------------
// Re-usable sub-schemas
// ---------------------------------------------------------------------------

const skemaWaktu = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "ralat.tetapan.waktu");

const skemaSlot = z
  .object({
    buka: skemaWaktu,
    tutup: skemaWaktu,
  })
  .refine((s) => s.buka < s.tutup, {
    message: "ralat.tetapan.waktu",
  });

const skemaSlotAtauTutup = z.union([skemaSlot, z.null()]);

// ---------------------------------------------------------------------------
// Main settings schema
// ---------------------------------------------------------------------------

export const skemaTetapan = z.object({
  nama: z.string().trim().min(1, "ralat.tetapan.nama").max(80, "ralat.tetapan.nama"),

  logo: z.string().refine((v) => v === "" || v.startsWith("/") || /^https:\/\//i.test(v), "ralat.tetapan.logo"),

  warna: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "ralat.tetapan.warna"),

  zonMasa: z.string().refine((v) => zonaWaktuSah.has(v), "ralat.tetapan.zonMasa"),

  waktuOperasi: z.object({
    isn: skemaSlotAtauTutup,
    sel: skemaSlotAtauTutup,
    rab: skemaSlotAtauTutup,
    kha: skemaSlotAtauTutup,
    jum: skemaSlotAtauTutup,
    sab: skemaSlotAtauTutup,
    aha: skemaSlotAtauTutup,
  }),

  tajuk: z.object({
    ms: z.string().min(1, "ralat.tetapan.tajuk").max(120, "ralat.tetapan.tajuk"),
    en: z.string().min(1, "ralat.tetapan.tajuk").max(120, "ralat.tetapan.tajuk"),
  }),

  subtajuk: z.object({
    ms: z.string().max(200, "ralat.tetapan.subtajuk"),
    en: z.string().max(200, "ralat.tetapan.subtajuk"),
  }),
});

export type Tetapan = z.infer<typeof skemaTetapan>;

// ---------------------------------------------------------------------------
// Parse and export the defaults (fail loudly at startup if JSON is malformed)
// ---------------------------------------------------------------------------

export const tetapanLalai: Tetapan = skemaTetapan.parse(lalaiJson);
