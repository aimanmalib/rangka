import { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { kepalaLaluan } from "./lib/keputusanLayout";

const antarabangsa = createMiddleware(routing);

/**
 * The request path and query reach server components in `kepalaLaluan`, so the layout can send a signed-out visitor to
 * sign-in and bring them back to the same page (a scanned QR keeps `?sumber=`). Any value the client sent is overwritten.
 * The header is set before next-intl runs, because its `next()` and `rewrite()` copy the request headers.
 */
export default function proxy(request: NextRequest) {
  const kepala = new Headers(request.headers);
  kepala.set(kepalaLaluan, request.nextUrl.pathname + request.nextUrl.search);
  return antarabangsa(new NextRequest(request, { headers: kepala }));
}

// Langkau api, _next dan laluan berpunca titik (manifest, ikon). / Skip api, _next and paths containing a dot.
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
