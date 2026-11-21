// Start route of the demo (demo R3). Only wiring: the handler lives in @rangka/aplikasi/demo/pelayan.
// Any method other than POST answers 405 from the handler itself.

import { laluanMula } from "@rangka/aplikasi/demo/pelayan";
import { dapatAuth, dapatDb, demoAplikasi, tetapanDemoAplikasi, urlAsasAplikasi } from "@/lib/pelayan";

export const dynamic = "force-dynamic";

export const { POST, GET, PUT, PATCH, DELETE, HEAD, OPTIONS } = laluanMula({
  dapatAuth,
  dapatDb,
  tetapan: tetapanDemoAplikasi,
  bahagian: demoAplikasi,
  urlAsas: urlAsasAplikasi,
});
