// SERVER-ONLY: import as "@rangka/aplikasi/demo/pelayan". The whole route module of `/api/demo/mula`, one for every app
// (demo task 14), so an app file is only wiring. Free of next/*.
//
// Every method goes to the one handler: `POST` starts a demo, any other method gets the handler's own 405
// (`Allow: POST`, `Cache-Control: no-store`, `X-Robots-Tag: noindex`) before anything is read or written.
// The handler's Response is returned as it is, so both `Set-Cookie` values (session and `dont_remember`) survive.

import { peerDariXff } from "@rangka/teras";
import { type PilihanMula, pengendaliMula } from "./mula";

/** The app's wiring. `aplikasi` is `bahagian.aplikasi`; the client address is read from `x-forwarded-for` (demo design). */
export type PilihanLaluanMula = Omit<PilihanMula, "aplikasi" | "peer"> & Partial<Pick<PilihanMula, "peer">>;

export interface LaluanMula {
  POST: (request: Request) => Promise<Response>;
  GET: (request: Request) => Promise<Response>;
  PUT: (request: Request) => Promise<Response>;
  PATCH: (request: Request) => Promise<Response>;
  DELETE: (request: Request) => Promise<Response>;
  HEAD: (request: Request) => Promise<Response>;
  OPTIONS: (request: Request) => Promise<Response>;
}

/**
 * The method handlers of the start route. The app does
 * `export const { POST, GET, PUT, PATCH, DELETE, HEAD, OPTIONS } = laluanMula({ ... })` and
 * `export const dynamic = "force-dynamic"` (a route segment option must be written in the route file itself).
 */
export function laluanMula(pilihan: PilihanLaluanMula): LaluanMula {
  const pengendali = pengendaliMula({
    ...pilihan,
    aplikasi: pilihan.bahagian.aplikasi,
    peer: pilihan.peer ?? ((request) => peerDariXff(request.headers.get("x-forwarded-for"))),
  });
  return {
    POST: pengendali,
    GET: pengendali,
    PUT: pengendali,
    PATCH: pengendali,
    DELETE: pengendali,
    HEAD: pengendali,
    OPTIONS: pengendali,
  };
}
