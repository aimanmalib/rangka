import { muatKonfig } from "@rangka/aplikasi";
import { z } from "zod";
import konfigMentah from "../konfig.json" with { type: "json" };
import { skemaTetapanTempah } from "./tetapan/skema";

export const konfig = muatKonfig(konfigMentah);

/** Tempah defaults from `konfig.json`, validated when this module loads (throws on a bad file). */
export const tetapanTempahKonfig = skemaTetapanTempah.parse(konfig.tetapan.tempah);

/** The demo organisation the home page links to. Same slug rule as skeleton R3 (a-z, 0-9, -, 3–40 chars). */
const skemaDemo = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,40}$/) });

export const tetapanDemo = skemaDemo.parse(konfig.tetapan.demo);
