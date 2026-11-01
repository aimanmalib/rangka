// apps/laman/src/app/api/auth/[...all]/route.ts
// Handles all better-auth API routes under /api/auth/*.
// Lazily resolves the auth singleton per request.

import { toNextJsHandler } from "better-auth/next-js";
import { dapatAuth } from "@/lib/pelayan";

export async function GET(request: Request) {
  const auth = await dapatAuth();
  return toNextJsHandler(auth).GET(request);
}

export async function POST(request: Request) {
  const auth = await dapatAuth();
  return toNextJsHandler(auth).POST(request);
}
