// Join route of the Hadir demo (demo R11). Only wiring: the handler is in `src/demo/sertaiHttp.ts`.
// Any method other than POST answers 405 from the handler itself.

import { peerDariXff } from "@rangka/teras";
import { pengendaliSertai } from "@/demo/sertaiHttp";
import { dapatAuth, dapatDb, tetapanDemoAplikasi, urlAsasAplikasi } from "@/lib/pelayan";

export const dynamic = "force-dynamic";

const pengendali = pengendaliSertai({
  dapatAuth,
  dapatDb,
  tetapan: tetapanDemoAplikasi,
  urlAsas: urlAsasAplikasi,
  peer: (request) => peerDariXff(request.headers.get("x-forwarded-for")),
});

export const POST = pengendali;
export const GET = pengendali;
export const PUT = pengendali;
export const PATCH = pengendali;
export const DELETE = pengendali;
export const HEAD = pengendali;
export const OPTIONS = pengendali;
