// SERVER-ONLY: import as "@rangka/aplikasi/demo/pelayan". Session of a server-created demo user (demo design "Session
// for a server-created user"). Free of next/*.
//
// Outside a better-auth endpoint there is no endpoint context for `setSessionCookie`, so the pieces are taken from the
// auth context of the instance, all of them better-auth's own (better-auth 1.7.14, checked in `dist/`):
//   - `ctx.internalAdapter.createSession(userId, dontRememberMe, override, overrideAll)` in `db/internal-adapter.mjs`;
//     `override` is spread after the defaults only when `overrideAll` is true, so `{ expiresAt }` with `overrideAll`
//     sets the expiry directly and no second UPDATE is needed;
//   - `ctx.authCookies.sessionToken` / `.dontRememberToken` ({ name, attributes }) and `ctx.sessionConfig` in
//     `cookies/index.mjs` and `context/create-context.mjs`;
//   - the signature is `makeSignature` of `better-auth/crypto` with `ctx.secret`, the helper `better-call` uses in
//     `serializeSignedCookie`: value = encodeURIComponent(`${token}.${base64(HMAC-SHA256(secret, token))}`).
//
// Why the second cookie: `getSession` pushes `expiresAt` out to a full session length when a session is within
// `updateAge` of its end (`api/routes/session.mjs`), unless the signed `dont_remember` cookie is present. A session
// capped at the tenant's expiry is always within that range, so without the cookie the first request would extend it
// past the tenant (demo R4: a session SHALL NOT outlive its tenant). `dont_remember` is better-auth's own switch for it.

import type { Auth } from "@rangka/teras/pelayan";
import { makeSignature } from "better-auth/crypto";

const MS_SAAT = 1000;

export interface PilihanSesiDemo {
  penggunaId: string;
  /** Expiry of the tenant, epoch ms. The session never outlives it. */
  tamatPada: number;
  /** The injected current instant, epoch ms. */
  sekarang: number;
}

export interface SesiDemo {
  /** The full `Set-Cookie` header value of the session cookie. */
  setCookie: string;
  /** Further `Set-Cookie` values to append to the same response (the signed `dont_remember` cookie). */
  setCookieLain: string[];
  /** `expiresAt` of the session row, epoch ms: the shorter of the normal length and `tamatPada`. */
  tamatSesi: number;
}

interface AtributKuki {
  domain?: string | undefined;
  path?: string | undefined;
  httpOnly?: boolean | undefined;
  secure?: boolean | undefined;
  sameSite?: string | undefined;
  partitioned?: boolean | undefined;
}

/** `name=value; Max-Age; Domain; Path; HttpOnly; Secure; SameSite; Partitioned`, in the order and spelling of better-call. */
function sirikanKuki(nama: string, nilai: string, a: AtributKuki, umurSaat: number): string {
  let kuki = `${nama}=${nilai}; Max-Age=${umurSaat}`;
  if (a.domain) kuki += `; Domain=${a.domain}`;
  if (a.path) kuki += `; Path=${a.path}`;
  if (a.httpOnly) kuki += "; HttpOnly";
  if (a.secure) kuki += "; Secure";
  if (a.sameSite) kuki += `; SameSite=${a.sameSite.charAt(0).toUpperCase()}${a.sameSite.slice(1)}`;
  if (a.partitioned) kuki += "; Partitioned";
  return kuki;
}

async function nilaiBertandatangan(nilai: string, rahsia: string): Promise<string> {
  return encodeURIComponent(`${nilai}.${await makeSignature(nilai, rahsia)}`);
}

/**
 * Create a login session for `penggunaId` and return the cookies that carry it. The session and its cookie last for
 * `min(sekarang + the instance's session length, tamatPada)`; the length is read from the auth context, not a constant.
 * Throws when the tenant is already expired (nothing is written then).
 */
export async function terbitSesiDemo(auth: Auth, pilihan: PilihanSesiDemo): Promise<SesiDemo> {
  const { penggunaId, tamatPada, sekarang } = pilihan;
  const ctx = await auth.$context;
  const tamatSesi = Math.min(sekarang + ctx.sessionConfig.expiresIn * MS_SAAT, tamatPada);
  const umurSaat = Math.floor((tamatSesi - sekarang) / MS_SAAT);
  if (umurSaat < 1) throw new Error("demo session: the tenant has already expired");

  const masa = new Date(sekarang);
  const sesi = await ctx.internalAdapter.createSession(
    penggunaId,
    true,
    { expiresAt: new Date(tamatSesi), createdAt: masa, updatedAt: masa },
    true,
  );
  if (sesi.expiresAt.getTime() !== tamatSesi) {
    throw new Error("demo session: better-auth did not keep the requested expiry");
  }

  const { sessionToken, dontRememberToken } = ctx.authCookies;
  return {
    setCookie: sirikanKuki(
      sessionToken.name,
      await nilaiBertandatangan(sesi.token, ctx.secret),
      sessionToken.attributes,
      umurSaat,
    ),
    setCookieLain: [
      sirikanKuki(
        dontRememberToken.name,
        await nilaiBertandatangan("true", ctx.secret),
        dontRememberToken.attributes,
        umurSaat,
      ),
    ],
    tamatSesi,
  };
}
