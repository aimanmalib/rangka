// Navigation items of an app (konfig.json `tetapan.navigasi`) and the filter by permission. Shared by every app:
// the app only names its own permission keys. Pure: no DB, no React, no Next.

import { type NamaIkon, namaIkon } from "@rangka/ui";
import { z } from "zod";

export interface ItemNavigasiKonfig<K extends string = string> {
  /** Message key under the app's nav namespace, and the identity of the item. */
  kunci: string;
  /** Path below `/o/<slug>`: "" is the organisation root. */
  laluan: string;
  ikon: NamaIkon;
  /** Shown only when this permission is true. Absent: shown to every member. */
  perlu?: K;
}

/**
 * Validate the raw `tetapan.navigasi` list. `kunciPerlu` are the permission names the app knows (may be empty).
 * Throws a message that names the field, so a bad config file fails loudly at load.
 */
export function muatNavigasiKonfig<K extends string>(
  mentah: unknown,
  kunciPerlu: readonly K[],
): ItemNavigasiKonfig<K>[] {
  const skema = z
    .array(
      z.object({
        kunci: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/, "must be a message key"),
        // "" = organisation root; otherwise /segment/segment
        laluan: z.string().regex(/^(\/[a-z0-9-]+)*$/, 'must be "" or a path like "/tetapan"'),
        ikon: z.enum(namaIkon),
        perlu: z
          .custom<K>((v) => typeof v === "string" && kunciPerlu.includes(v as K), "unknown permission")
          .optional(),
      }),
    )
    .min(1)
    .refine((l) => new Set(l.map((i) => i.kunci)).size === l.length, "kunci must be unique")
    .refine((l) => new Set(l.map((i) => i.laluan)).size === l.length, "laluan must be unique");

  const hasil = skema.safeParse(mentah);
  if (hasil.success) return hasil.data as ItemNavigasiKonfig<K>[];
  const isu = hasil.error.issues[0];
  const medan =
    isu === undefined || isu.path.length === 0 ? "tetapan.navigasi" : `tetapan.navigasi.${isu.path.join(".")}`;
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

/** The items a member may use, in the configured order. `kebenaran` maps a permission name to true or false. */
export function saringNavigasi<K extends string, I extends { perlu?: K }>(
  item: readonly I[],
  kebenaran: { readonly [P in K]: boolean },
): I[] {
  return item.filter((i) => i.perlu === undefined || kebenaran[i.perlu] === true);
}
