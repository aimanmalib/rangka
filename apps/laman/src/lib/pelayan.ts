// apps/laman/src/lib/pelayan.ts
// SERVER-ONLY — do not import from client components.
// Lazily-created singletons for the database connection and auth instance.

import * as fs from "node:fs";
import * as path from "node:path";
import type { Auth, Db } from "@rangka/teras/pelayan";
import { ciptaAuth, migrasiDb, sambungDb } from "@rangka/teras/pelayan";
import { headers } from "next/headers";

// ---------------------------------------------------------------------------
// Resolve database file path
// ---------------------------------------------------------------------------

function akarRepo(): string {
  // In the laman app, process.cwd() ends with "apps/laman" when running
  // via `next dev` or `next build` from that directory.
  const cwd = process.cwd();
  let repoRoot: string;
  if (cwd.endsWith("apps/laman") || cwd.endsWith("apps\\laman")) {
    repoRoot = path.resolve(cwd, "../..");
  } else {
    // Fallback: assume we're at the monorepo root
    repoRoot = cwd;
  }
  return repoRoot;
}

function folderMigrasi(): string {
  return process.env.RANGKA_MIGRASI_DIR ?? path.join(akarRepo(), "packages", "teras", "drizzle");
}

// ---------------------------------------------------------------------------
// dapatDb — lazy singleton DB connection with migrations
// ---------------------------------------------------------------------------

let dbSingleton: Db | null = null;
let dbReady = false;

export async function dapatDb(): Promise<Db> {
  if (dbSingleton && dbReady) return dbSingleton;

  const dbUrl = process.env.RANGKA_DB_URL ?? `file:${path.join(akarRepo(), "state", "rangka.db")}`;

  // Ensure the state directory exists when using a file-based DB
  if (dbUrl.startsWith("file:")) {
    const dbPath = dbUrl.slice("file:".length);
    const stateDir = path.dirname(dbPath);
    fs.mkdirSync(stateDir, { recursive: true });
  }

  const db = await sambungDb(dbUrl);
  await migrasiDb(db, folderMigrasi());

  dbSingleton = db;
  dbReady = true;
  return db;
}

// ---------------------------------------------------------------------------
// dapatAuth — lazy singleton Auth instance
// ---------------------------------------------------------------------------

let authSingleton: Auth | null = null;

export async function dapatAuth(): Promise<Auth> {
  if (authSingleton) return authSingleton;

  const db = await dapatDb();

  const rahsia = process.env.BETTER_AUTH_SECRET;

  let rahsiaBerkesan: string;
  if (!rahsia) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "BETTER_AUTH_SECRET mesti ditetapkan dalam persekitaran produksi. " +
          "Set the BETTER_AUTH_SECRET environment variable to a random 32+ character string.",
      );
    }
    // Development fallback — JANGAN gunakan dalam produksi.
    // This constant is intentionally weak and only used when NODE_ENV !== "production".
    rahsiaBerkesan = "rangka-dev-only-secret-tidak-selamat-jangan-guna-produksi";
  } else {
    rahsiaBerkesan = rahsia;
  }

  const urlAsas = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

  authSingleton = ciptaAuth(db, {
    rahsia: rahsiaBerkesan,
    urlAsas,
    namaKuki: "laman",
  });

  return authSingleton;
}

// ---------------------------------------------------------------------------
// sesiSemasa — get the current session from the request headers
// Returns the user object or null if not signed in.
// ---------------------------------------------------------------------------

export async function sesiSemasa() {
  const auth = await dapatAuth();
  const requestHeaders = await headers();

  const sesi = await auth.api.getSession({
    headers: requestHeaders,
  });

  return sesi?.user ?? null;
}
