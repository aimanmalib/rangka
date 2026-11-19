import { proxyAplikasi } from "@rangka/aplikasi/proxy";
import { routing } from "./i18n/routing";

// The shared proxy sets the path header for the layout (sign-in return) and runs next-intl.
export default proxyAplikasi(routing);

// Langkau api, _next dan laluan berpunca titik (manifest, ikon). / Skip api, _next and paths containing a dot.
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
