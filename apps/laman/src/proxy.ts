import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Padankan semua laluan kecuali api, _next, dan fail berstatic
  // Match all paths except api, _next, and static files
  // Laluan dengan titik (/manifest.webmanifest, /ikon/*.png) dilangkau, jadi tidak diubah hala ke locale.
  // Paths containing a dot (/manifest.webmanifest, /ikon/*.png) are skipped, so never redirected to a locale.
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
