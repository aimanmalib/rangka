import { muatKonfig } from "@rangka/aplikasi";
import konfigMentah from "../konfig.json" with { type: "json" };
import { skemaTetapanTempah } from "./tetapan/skema";

export const konfig = muatKonfig(konfigMentah);

/** Tempah defaults from `konfig.json`, validated when this module loads (throws on a bad file). */
export const tetapanTempahKonfig = skemaTetapanTempah.parse(konfig.tetapan.tempah);
