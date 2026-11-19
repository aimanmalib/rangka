// QR block of `konfig.json` (`tetapan.qr`), shared by the apps that draw a QR. Free of next/*.

import { arasEcc } from "@rangka/teras";
import { z } from "zod";

/** Error correction level and quiet zone in modules (the QR standard asks for at least 4). */
export const skemaQr = z.object({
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
