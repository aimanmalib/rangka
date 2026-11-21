import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

// Langkau api, _next dan laluan berpunca titik (manifest, ikon). / Skip api, _next and paths containing a dot.
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
