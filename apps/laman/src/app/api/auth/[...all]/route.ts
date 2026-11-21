// Handles all better-auth API routes under /api/auth/*. The handler lives in @rangka/aplikasi/auth.

import { pengendaliAuth } from "@rangka/aplikasi/auth";
import { daftarAwam, dapatAuth } from "@/lib/pelayan";

export const { GET, POST } = pengendaliAuth(dapatAuth, { daftarAwam });
