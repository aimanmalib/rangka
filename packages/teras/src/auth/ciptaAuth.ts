// packages/teras/src/auth/ciptaAuth.ts
// Server-only — do not import from client bundles.
// Factory wrapper around better-auth that binds the drizzle SQLite adapter
// and enforces the Rangka auth schema table mapping.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Db } from "../db/sambung";
import { akaun, pengesahan, pengguna, sesi } from "../db/skema";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface PilihanAuth {
  /** JWT / cookie signing secret — must be 32+ chars. Never log. */
  rahsia: string;
  /** Base URL for better-auth (e.g. "https://rangka.sasateguh.com") */
  urlAsas: string;
  /** Cookie prefix — defaults to "rangka" */
  namaKuki?: string;
  /**
   * Whether public sign-up works on this instance (default false). Maps to better-auth `disableSignUp`, which
   * covers the HTTP endpoint AND `auth.api.signUpEmail`. Code that creates accounts on the server (the seed, test
   * fixtures) builds its own private instance with `true`; it never goes through the public endpoint.
   */
  daftarAwam?: boolean;
}

// ---------------------------------------------------------------------------
// ciptaAuth — create a better-auth instance bound to the given drizzle Db
// ---------------------------------------------------------------------------

export function ciptaAuth(db: Db, pilihan: PilihanAuth) {
  return betterAuth({
    secret: pilihan.rahsia,
    baseURL: pilihan.urlAsas,
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: pengguna,
        session: sesi,
        account: akaun,
        verification: pengesahan,
      },
    }),
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: 8,
      disableSignUp: !(pilihan.daftarAwam ?? false),
    },
    advanced: {
      cookiePrefix: pilihan.namaKuki ?? "rangka",
    },
  });
}

// ---------------------------------------------------------------------------
// Auth type — useful for type-safe access in consuming modules
// ---------------------------------------------------------------------------

export type Auth = ReturnType<typeof ciptaAuth>;
