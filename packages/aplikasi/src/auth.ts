// packages/aplikasi/src/auth.ts
// SERVER-ONLY: import as "@rangka/aplikasi/auth". Pengendali laluan /api/auth/* untuk better-auth, dikongsi semua aplikasi.
// The /api/auth/* route handlers for better-auth, shared by every app. The auth singleton is resolved per request.

import type { Auth } from "@rangka/teras/pelayan";
import { toNextJsHandler } from "better-auth/next-js";

type Kaedah = "GET" | "POST";

export function pengendaliAuth(
  dapatAuth: () => Promise<Auth>,
): Record<Kaedah, (request: Request) => Promise<Response>> {
  const kendali = (kaedah: Kaedah) => async (request: Request) => toNextJsHandler(await dapatAuth())[kaedah](request);
  const pengendali = { GET: kendali("GET"), POST: kendali("POST") };
  return pengendali;
}
