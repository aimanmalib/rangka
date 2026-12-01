// HTTP helpers of the demo start handler (demo design "Start handler"). Free of next/*: plain `Request` and `Response`.

import { isLokaliti, type Lokaliti, lokalitiLalai } from "@rangka/teras";

/** Sent on EVERY response of the start route: never cached, never indexed (demo R3). */
const kepalaSelamat = { "cache-control": "no-store", "x-robots-tag": "noindex" } as const;

/** A response with no body and the safe headers. */
export function jawab(status: number, tambahan: Record<string, string> = {}): Response {
  return new Response(null, { status, headers: { ...kepalaSelamat, ...tambahan } });
}

/**
 * A 303 redirect with the safe headers and any cookies. The location is a path: the browser resolves it against the
 * public host, which the app (behind a proxy) cannot always rebuild from the request URL.
 */
export function alih(lokasi: string, kuki: readonly string[] = []): Response {
  const kepala = new Headers(kepalaSelamat);
  kepala.set("location", lokasi);
  for (const k of kuki) kepala.append("set-cookie", k);
  return new Response(null, { status: 303, headers: kepala });
}

/**
 * The Origin of the request, or the origin of its Referer when there is no Origin header at all, must be the origin of
 * the app's auth base URL. `Origin: null`, an empty Origin, a foreign one, or neither header: not the same.
 */
export function asalSama(request: Request, urlAsas: string): boolean {
  const sasaran = new URL(urlAsas).origin;
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === sasaran;
  const referer = request.headers.get("referer");
  if (referer === null) return false;
  try {
    return new URL(referer).origin === sasaran;
  } catch {
    return false;
  }
}

/** The form fields `butang` and `lokal`. An unreadable body or an unknown locale gives `null` and the default locale. */
export async function bacaBorang(request: Request): Promise<{ butang: string | null; lokal: Lokaliti }> {
  try {
    const borang = await request.formData();
    const butang = borang.get("butang");
    const lokal = borang.get("lokal");
    return {
      butang: typeof butang === "string" ? butang : null,
      lokal: isLokaliti(lokal) ? lokal : lokalitiLalai,
    };
  } catch {
    return { butang: null, lokal: lokalitiLalai };
  }
}

export type KodRalatDemo = "mati" | "had" | "penuh" | "gagal" | "sertaiTiada";

/** The sign-in page with the demo message (`?demo=<kod>`, and `&minit=<n>` for the rate limit). */
export function lokasiRalat(lokal: Lokaliti, kod: KodRalatDemo, minit?: number): string {
  return `/${lokal}/masuk?demo=${kod}${minit === undefined ? "" : `&minit=${minit}`}`;
}
