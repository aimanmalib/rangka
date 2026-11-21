// SERVER-ONLY: import as "@rangka/aplikasi/auth". Pengendali laluan /api/auth/* untuk better-auth, dikongsi semua aplikasi.
// The /api/auth/* route handlers for better-auth, shared by every app. The auth singleton is resolved per request.
//
// Public sign-up is closed here, before better-auth runs (demo R6). better-auth's own `disableSignUp` also refuses,
// but with 400, not 403 (see auth.test.ts), so the wrapper answers first and never reads the body.

import type { Auth } from "@rangka/teras/pelayan";
import { toNextJsHandler } from "better-auth/next-js";

type Kaedah = "GET" | "POST";

export interface PilihanPengendaliAuth {
  /** Whether public sign-up is open. Called on every request, so a change of setting needs no restart of the handler. */
  daftarAwam: () => boolean;
}

const awalanDaftar = "api/auth/sign-up";
const hadNyahkod = 5;

/**
 * Canonical form of a URL path for the sign-up check: percent-decoded (repeatedly, so `%252D` is caught too),
 * lower case, backslashes as slashes, empty and `.` segments dropped, `..` resolved. Returns `null` when the path
 * cannot be decoded; the caller treats that as a sign-up path (fail closed).
 */
export function jalanNormal(jalan: string): string | null {
  let semasa = jalan;
  for (let i = 0; i < hadNyahkod; i++) {
    let seterusnya: string;
    try {
      seterusnya = decodeURIComponent(semasa);
    } catch {
      return null;
    }
    if (seterusnya === semasa) break;
    semasa = seterusnya;
  }
  const bahagian: string[] = [];
  for (const b of semasa.toLowerCase().replaceAll("\\", "/").split("/")) {
    if (b === "" || b === ".") continue;
    if (b === "..") bahagian.pop();
    else bahagian.push(b);
  }
  return bahagian.join("/");
}

/** True when the URL path is `/api/auth/sign-up` or below it, whatever the case, slashes or percent-encoding. */
export function adalahJalanDaftar(url: string): boolean {
  const jalan = jalanNormal(new URL(url).pathname);
  return jalan === null || jalan === awalanDaftar || jalan.startsWith(`${awalanDaftar}/`);
}

function jawapanDaftarTutup(): Response {
  return new Response(JSON.stringify({ ralat: "ralat.demo.daftarTutup" }), {
    status: 403,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export function pengendaliAuth(
  dapatAuth: () => Promise<Auth>,
  pilihan: PilihanPengendaliAuth,
): Record<Kaedah, (request: Request) => Promise<Response>> {
  const kendali = (kaedah: Kaedah) => async (request: Request) => {
    if (kaedah === "POST" && !pilihan.daftarAwam() && adalahJalanDaftar(request.url)) return jawapanDaftarTutup();
    return toNextJsHandler(await dapatAuth())[kaedah](request);
  };
  const pengendali = { GET: kendali("GET"), POST: kendali("POST") };
  return pengendali;
}
