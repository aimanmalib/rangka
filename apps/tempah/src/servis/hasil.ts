// Tempah-specific error matcher. The shared result helpers live in `@rangka/teras`.
import { teksRalat } from "@rangka/teras";

/** True when the overlap trigger of migration 0001 refused a write. */
export function adalahRalatBertindih(ralat: unknown): boolean {
  return teksRalat(ralat).includes("ralat.tempah.bertindih");
}
