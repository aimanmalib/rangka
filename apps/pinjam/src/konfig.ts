import { muatKonfig } from "@rangka/aplikasi";
import konfigMentah from "../konfig.json" with { type: "json" };

export const konfig = muatKonfig(konfigMentah);
