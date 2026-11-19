// Shared proxy of every app (subpath "@rangka/aplikasi/proxy"). The app's own src/proxy.ts is one line plus its static
// `config` matcher, which Next.js requires to be a literal in the app file.

import { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { kepalaLaluan } from "./keputusanLayout";

// An app's `routing` (defineRouting with localePrefix "always", no localized pathnames).
type Penghalaan = Parameters<typeof createMiddleware<readonly string[]>>[0];

/**
 * A copy of the request whose `kepalaLaluan` header holds its path and query, so a server component can send a signed-out
 * visitor to sign-in and bring them back to the same page (a scanned QR keeps its query). A value the client sent is overwritten.
 */
export function denganKepalaLaluan(request: NextRequest): NextRequest {
  const kepala = new Headers(request.headers);
  kepala.set(kepalaLaluan, request.nextUrl.pathname + request.nextUrl.search);
  return new NextRequest(request, { headers: kepala });
}

/**
 * The proxy function of an app: sets the path header first, then runs next-intl. The order matters, because next-intl's
 * `next()` and `rewrite()` copy the request headers.
 */
export function proxyAplikasi(
  routing: Penghalaan,
): (request: NextRequest) => ReturnType<ReturnType<typeof createMiddleware>> {
  const antarabangsa = createMiddleware(routing);
  return (request) => antarabangsa(denganKepalaLaluan(request));
}
