import { skemaTetapan as skema, tetapanLalai } from "@rangka/teras";
import { z } from "zod";

/** The organisation settings schema (JSON Schema) and the defaults file, both read from `@rangka/teras`. */
export function skemaTetapan() {
  return { skema: z.toJSONSchema(skema), lalai: tetapanLalai };
}
