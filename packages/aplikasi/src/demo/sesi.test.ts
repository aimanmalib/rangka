// Tests of the session issued to a server-created demo user (demo task 12). Invented data only.
// The cookie must be exactly what better-auth would set itself: same name, same signature, same attributes.

import { type Auth, ciptaAuth, skema } from "@rangka/teras/pelayan";
import { parseSetCookieHeader } from "better-auth/cookies";
import { beforeAll, describe, expect, it } from "vitest";
import { akaunSemai, rahsiaUjian, sediaAuthUjian } from "../authUjian";
import { terbitSesiDemo } from "./sesi";

type Sedia = Awaited<ReturnType<typeof sediaAuthUjian>>;
let sedia: Sedia;

const MS_SAAT = 1000;
const MS_HARI = 86_400_000;
const urlHttp = "http://localhost";
const urlHttps = "https://demo.contoh.test";
const rahsiaLain = "rahsia-lain-untuk-ujian-sesi-demo-32-watak!";

const buatAuth = (nama: string, urlAsas = urlHttp, rahsia = rahsiaUjian) =>
  ciptaAuth(sedia.db, { rahsia, urlAsas, namaKuki: nama });

let bilPengguna = 0;
/** A user with no session row, not even the sign-up one (so the session rows of a test are only its own). */
async function penggunaBaharu(): Promise<string> {
  bilPengguna += 1;
  const hasil = await sedia.persendirian.api.signUpEmail({
    body: { name: `Pelawat Sesi ${bilPengguna}`, email: `sesi-${bilPengguna}@contoh.test`, password: "KataLaluan8!" },
  });
  // The instance signs the new user in (autoSignIn), which leaves one session row; remove it.
  const ctx = await sedia.persendirian.$context;
  await ctx.internalAdapter.deleteUserSessions(hasil.user.id);
  return hasil.user.id;
}

/** `name=value` pairs of every cookie the call set, as a request `Cookie` header. */
const kuki = (s: { setCookie: string; setCookieLain: string[] }) =>
  [s.setCookie, ...s.setCookieLain].map((c) => c.split(";")[0]).join("; ");

const sesiDari = (cookie: string, auth: Auth) => auth.api.getSession({ headers: new Headers({ cookie }) });

/** Name and attributes of the one cookie in a `Set-Cookie` header value. */
function uraiKuki(nilai: string) {
  const entri = [...parseSetCookieHeader(nilai)][0];
  if (entri === undefined) throw new Error("no cookie in the header value");
  return { nama: entri[0], atribut: entri[1] };
}

async function barisSesi(penggunaId: string) {
  return (await sedia.db.select().from(skema.sesi)).filter((b) => b.userId === penggunaId);
}

beforeAll(async () => {
  sedia = await sediaAuthUjian();
});

describe("terbitSesiDemo: the cookie is a real better-auth session cookie", () => {
  it.each([
    ["http", urlHttp],
    ["https", urlHttps],
  ])("is accepted by getSession of the same instance (%s)", async (_nama, url) => {
    const auth = buatAuth("demoapp", url);
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + MS_HARI, sekarang });
    const hasil = await sesiDari(kuki(s), auth);
    expect(hasil?.user.id).toBe(penggunaId);
    expect(hasil?.session.userId).toBe(penggunaId);
  });

  it("is refused by an instance with another cookie name", async () => {
    const auth = buatAuth("demoapp");
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + MS_HARI, sekarang });
    expect(await sesiDari(kuki(s), buatAuth("appLain"))).toBeNull();
  });

  it("is refused by an instance with another secret", async () => {
    const auth = buatAuth("demoapp");
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + MS_HARI, sekarang });
    expect(await sesiDari(kuki(s), buatAuth("demoapp", urlHttp, rahsiaLain))).toBeNull();
  });

  it("is refused when the value is tampered with", async () => {
    const auth = buatAuth("demoapp");
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + MS_HARI, sekarang });
    const rosak = kuki(s).replace("session_token=", "session_token=x");
    expect(await sesiDari(rosak, auth)).toBeNull();
  });

  it("returns the session cookie and the signed dont_remember cookie that stops better-auth refreshing it", async () => {
    const auth = buatAuth("demoapp");
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + MS_HARI, sekarang });
    expect(s.setCookie).toContain("session_token=");
    expect(s.setCookieLain).toHaveLength(1);
    expect(s.setCookieLain[0]).toContain("dont_remember=");
  });
});

describe("terbitSesiDemo: expiry is the shorter of the normal length and the tenant", () => {
  it("uses tamatPada when it is earlier than the normal length, and getSession does not extend it", async () => {
    const auth = buatAuth("demoapp");
    const normalMs = (await auth.$context).sessionConfig.expiresIn * MS_SAAT;
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const tamatPada = sekarang + MS_HARI; // a day: far below the normal length
    expect(tamatPada).toBeLessThan(sekarang + normalMs);

    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada, sekarang });
    expect(s.tamatSesi).toBe(tamatPada);
    const [baris] = await barisSesi(penggunaId);
    expect(baris?.expiresAt.getTime()).toBe(tamatPada);

    // better-auth refreshes a session that is within `updateAge` of its end; that must not happen here.
    expect((await sesiDari(kuki(s), auth))?.user.id).toBe(penggunaId);
    expect((await sesiDari(kuki(s), auth))?.user.id).toBe(penggunaId);
    const [kemudian] = await barisSesi(penggunaId);
    expect(kemudian?.expiresAt.getTime()).toBe(tamatPada);
  });

  it("uses the normal length of the instance when the tenant lasts longer", async () => {
    const auth = buatAuth("demoapp");
    const normalMs = (await auth.$context).sessionConfig.expiresIn * MS_SAAT;
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + normalMs + MS_HARI, sekarang });
    expect(s.tamatSesi).toBe(sekarang + normalMs);
    const [baris] = await barisSesi(penggunaId);
    expect(baris?.expiresAt.getTime()).toBe(sekarang + normalMs);
  });

  it("reads the normal length from the instance, not from a constant", async () => {
    const pendek = ciptaAuth(sedia.db, {
      rahsia: rahsiaUjian,
      urlAsas: urlHttp,
      namaKuki: "demoapp",
    });
    const ctx = await pendek.$context;
    const asal = ctx.sessionConfig.expiresIn;
    ctx.sessionConfig.expiresIn = 3600; // an hour
    try {
      const penggunaId = await penggunaBaharu();
      const sekarang = Date.now();
      const s = await terbitSesiDemo(pendek, { penggunaId, tamatPada: sekarang + MS_HARI, sekarang });
      expect(s.tamatSesi).toBe(sekarang + 3600 * MS_SAAT);
    } finally {
      ctx.sessionConfig.expiresIn = asal;
    }
  });

  it("sets the cookie lifetime to the remaining life of the session, never longer", async () => {
    const auth = buatAuth("demoapp");
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + 90 * MS_SAAT, sekarang });
    for (const c of [s.setCookie, ...s.setCookieLain]) {
      expect(uraiKuki(c).atribut["max-age"]).toBe(90);
    }
  });

  it("refuses a tenant that has already expired and writes no session", async () => {
    const auth = buatAuth("demoapp");
    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    await expect(terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang, sekarang })).rejects.toThrow();
    expect(await barisSesi(penggunaId)).toHaveLength(0);
  });
});

describe("terbitSesiDemo: attributes equal those of a normal sign-in", () => {
  it.each([
    ["http", urlHttp],
    ["https", urlHttps],
  ])("name, HttpOnly, SameSite, Path, Secure and Max-Age (%s)", async (_nama, url) => {
    const auth = buatAuth("demoapp", url);
    const masuk = await auth.api.signInEmail({
      body: { email: akaunSemai.email, password: akaunSemai.password },
      returnHeaders: true,
    });
    const biasa = masuk.headers.getSetCookie().find((c) => c.includes("session_token="));
    expect(biasa).toBeDefined();

    const penggunaId = await penggunaBaharu();
    const sekarang = Date.now();
    const normalMs = (await auth.$context).sessionConfig.expiresIn * MS_SAAT;
    const s = await terbitSesiDemo(auth, { penggunaId, tamatPada: sekarang + normalMs + MS_HARI, sekarang });

    const a = uraiKuki(biasa ?? "");
    const b = uraiKuki(s.setCookie);
    expect(b.nama).toBe(a.nama);
    expect(b.atribut.httponly).toBe(true);
    for (const kunci of ["httponly", "samesite", "path", "secure", "domain", "partitioned", "max-age"] as const) {
      expect(b.atribut[kunci]).toEqual(a.atribut[kunci]);
    }
    expect(b.atribut.secure === true).toBe(url.startsWith("https://"));
    expect(b.nama.startsWith("__Secure-")).toBe(url.startsWith("https://"));
  });
});
