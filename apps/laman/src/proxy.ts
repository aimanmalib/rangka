import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Padankan semua laluan kecuali api, _next, dan fail berstatic
  // Match all paths except api, _next, and static files
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
