import { muatKonfig } from "@rangka/aplikasi";
import { arasEcc } from "@rangka/teras";
import { namaIkon } from "@rangka/ui";
import { z } from "zod";
import konfigMentah from "../konfig.json" with { type: "json" };
import { type ItemNavigasi, kunciPerlu } from "./domain/navigasi";
import { jenisTempoh } from "./domain/penggunaan";
import { skemaTetapanTempah } from "./tetapan/skema";

export const konfig = muatKonfig(konfigMentah);

/** Tempah defaults from `konfig.json`, validated when this module loads (throws on a bad file). */
export const tetapanTempahKonfig = skemaTetapanTempah.parse(konfig.tetapan.tempah);

/** The demo organisation the home page links to. Same slug rule as skeleton R3 (a-z, 0-9, -, 3–40 chars). */
const skemaDemo = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,40}$/) });

export const tetapanDemo = skemaDemo.parse(konfig.tetapan.demo);

/** Limits of the booking form. The title length is a form limit, not a booking rule, so it lives in config, not in JSX. */
const skemaBorang = z.object({
  panjangTajukMaks: z.number().int().min(1).max(500),
  /** Longest rejection reason a pentadbir may type. */
  panjangSebabMaks: z.number().int().min(1).max(1000),
  /** Longest label of a resource type, per language, on the settings screen. */
  panjangLabelJenisMaks: z.number().int().min(1).max(200),
  /** Most resource types one organisation may list. */
  bilJenisMaks: z.number().int().min(1).max(100),
});

export const tetapanBorang = skemaBorang.parse(konfig.tetapan.borang);

/** Row caps of the list screens ("my tempahan", approvals), so a page never reads an unbounded table. */
const skemaSenarai = z.object({
  hadTempahanSaya: z.number().int().min(1).max(1000),
  hadKelulusan: z.number().int().min(1).max(1000),
});

export const tetapanSenarai = skemaSenarai.parse(konfig.tetapan.senarai);

/** Navigation items (shell bottom bar and left rail). `perlu` names a boolean permission of `Kebenaran`. */
const skemaNavigasi = z
  .array(
    z.object({
      kunci: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/, "must be a message key"),
      // "" = organisation root; otherwise /segment/segment
      laluan: z.string().regex(/^(\/[a-z0-9-]+)*$/, 'must be "" or a path like "/tetapan"'),
      ikon: z.enum(namaIkon),
      perlu: z.enum(kunciPerlu).optional(),
    }),
  )
  .min(1)
  .refine((l) => new Set(l.map((i) => i.kunci)).size === l.length, "kunci must be unique")
  .refine((l) => new Set(l.map((i) => i.laluan)).size === l.length, "laluan must be unique");

/** Validate the raw `tetapan.navigasi` list; throws a message that names the field. */
export function muatNavigasi(mentah: unknown): ItemNavigasi[] {
  const hasil = skemaNavigasi.safeParse(mentah);
  if (hasil.success) return hasil.data;
  const isu = hasil.error.issues[0];
  const medan =
    isu === undefined || isu.path.length === 0 ? "tetapan.navigasi" : `tetapan.navigasi.${isu.path.join(".")}`;
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

export const tetapanNavigasi = muatNavigasi(konfig.tetapan.navigasi);

/** Report defaults: the first weekday of a week (ISO number, 1 = Monday … 7 = Sunday) and the period shown first. */
const skemaLaporan = z.object({
  mulaMinggu: z.number().int().min(1).max(7),
  tempohLalai: z.enum(jenisTempoh),
});

/** Validate the raw `tetapan.laporan` block; throws a message that names the field. */
export function muatTetapanLaporan(mentah: unknown): z.infer<typeof skemaLaporan> {
  const hasil = skemaLaporan.safeParse(mentah);
  if (hasil.success) return hasil.data;
  const isu = hasil.error.issues[0];
  const medan =
    isu === undefined || isu.path.length === 0 ? "tetapan.laporan" : `tetapan.laporan.${isu.path.join(".")}`;
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

export const tetapanLaporan = muatTetapanLaporan(konfig.tetapan.laporan);

/** QR sign of a sumber (R14): error correction level and quiet zone in modules (the QR standard asks for at least 4). */
const skemaQr = z.object({
  ecc: z.enum(arasEcc),
  zonSenyap: z.number().int().min(4).max(16),
});

/** Validate the raw `tetapan.qr` block; throws a message that names the field. */
export function muatTetapanQr(mentah: unknown): z.infer<typeof skemaQr> {
  const hasil = skemaQr.safeParse(mentah);
  if (hasil.success) return hasil.data;
  const isu = hasil.error.issues[0];
  const medan = isu === undefined || isu.path.length === 0 ? "tetapan.qr" : `tetapan.qr.${isu.path.join(".")}`;
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

export const tetapanQr = muatTetapanQr(konfig.tetapan.qr);

/** Auth base URL used in development when `BETTER_AUTH_URL` is unset: an http(s) URL with no path. */
export const skemaAuth = z.object({
  urlAsasLalai: z
    .string()
    .url()
    .refine(
      (v) => /^https?:\/\/[^/?#]+$/.test(v),
      "must be an http(s) origin without a path, like http://localhost:3101",
    ),
});

/** Validate the raw `tetapan.auth` block; throws a message that names the field. */
export function muatTetapanAuth(mentah: unknown): z.infer<typeof skemaAuth> {
  const hasil = skemaAuth.safeParse(mentah);
  if (hasil.success) return hasil.data;
  const isu = hasil.error.issues[0];
  const medan = isu === undefined || isu.path.length === 0 ? "tetapan.auth" : `tetapan.auth.${isu.path.join(".")}`;
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

export const tetapanAuth = muatTetapanAuth(konfig.tetapan.auth);
