// Auth block of `konfig.json` (`tetapan.auth`), shared by every app. Free of next/*.

import { z } from "zod";

/** Auth base URL used in development when `BETTER_AUTH_URL` is unset: an http(s) URL with no path. */
export const skemaAuth = z.object({
  urlAsasLalai: z
    .string()
    .url()
    .refine(
      (v) => /^https?:\/\/[^/?#]+$/.test(v),
      "must be an http(s) origin without a path, like http://localhost:3000",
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
