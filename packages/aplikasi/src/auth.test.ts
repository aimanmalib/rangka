// Tests of the auth route handler (demo R6, task 10): sign-up closed before better-auth runs, sign-in untouched.

import { ciptaAuth } from "@rangka/teras/pelayan";
import { toNextJsHandler } from "better-auth/next-js";
import { beforeAll, describe, expect, it } from "vitest";
import { adalahJalanDaftar, jalanNormal, pengendaliAuth } from "./auth";
import {
  akaunSemai,
  badanDaftarSah,
  bilPengguna,
  permintaanPost,
  rahsiaUjian,
  sediaAuthUjian,
  urlAsasUjian,
} from "./authUjian";

type Sedia = Awaited<ReturnType<typeof sediaAuthUjian>>;
let sedia: Sedia;

beforeAll(async () => {
  sedia = await sediaAuthUjian();
});

describe("adalahJalanDaftar", () => {
  it.each([
    "/api/auth/sign-up",
    "/api/auth/sign-up/",
    "/api/auth/sign-up/email",
    "/API/AUTH/SIGN-UP/EMAIL",
    "/api/auth/sign%2Dup/email",
    "/api/auth/sign%2dup",
    "/api/auth/sign%252Dup/email",
    "/api/auth/sign-up%2Femail",
    "//api//auth//sign-up//email",
    "/api/auth/x/%2e%2e/sign-up/email",
    "/api\\auth\\sign-up",
  ])("%s is a sign-up path", (jalan) => {
    expect(adalahJalanDaftar(`${urlAsasUjian}${jalan}`)).toBe(true);
  });

  it.each([
    "/api/auth/sign-in/email",
    "/api/auth/get-session",
    "/api/auth/sign-upx",
    "/api/auth/x/sign-up",
    "/api/auth/sign-out",
    "/ms/masuk",
  ])("%s is not", (jalan) => {
    expect(adalahJalanDaftar(`${urlAsasUjian}${jalan}`)).toBe(false);
  });

  it("fails closed on a path that cannot be decoded", () => {
    expect(jalanNormal("/api/auth/%zz")).toBeNull();
    expect(adalahJalanDaftar(`${urlAsasUjian}/api/auth/%zz`)).toBe(true);
  });
});

describe("pengendaliAuth with sign-up off", () => {
  it("answers 403 JSON, no-store, and creates no user", async () => {
    const h = pengendaliAuth(async () => sedia.aplikasi, { daftarAwam: () => false });
    const sebelum = await bilPengguna(sedia.db);
    const res = await h.POST(permintaanPost("/api/auth/sign-up/email", badanDaftarSah()));
    expect(res.status).toBe(403);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ralat: "ralat.demo.daftarTutup" });
    expect(await bilPengguna(sedia.db)).toBe(sebelum);
  });

  it("does not read the body", async () => {
    const h = pengendaliAuth(async () => sedia.aplikasi, { daftarAwam: () => false });
    const req = permintaanPost("/api/auth/sign-up/email", badanDaftarSah());
    await h.POST(req);
    expect(req.bodyUsed).toBe(false);
  });

  it("keeps sign-in of a seeded account working: 200 and a session cookie that getSession accepts", async () => {
    const h = pengendaliAuth(async () => sedia.aplikasi, { daftarAwam: () => false });
    const res = await h.POST(
      permintaanPost(
        "/api/auth/sign-in/email",
        JSON.stringify({ email: akaunSemai.email, password: akaunSemai.password }),
      ),
    );
    expect(res.status).toBe(200);
    const kuki = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    expect(kuki).toContain("session_token");

    const sesi = await h.GET(new Request(`${urlAsasUjian}/api/auth/get-session`, { headers: { cookie: kuki } }));
    expect(sesi.status).toBe(200);
    expect(((await sesi.json()) as { user: { email: string } }).user.email).toBe(akaunSemai.email);
  });

  it("does not touch a GET to a sign-up path (sign-up is POST only)", async () => {
    const h = pengendaliAuth(async () => sedia.aplikasi, { daftarAwam: () => false });
    const res = await h.GET(new Request(`${urlAsasUjian}/api/auth/sign-up/email`));
    expect(res.status).not.toBe(403);
  });

  it("reads the switch on every request", async () => {
    let buka = false;
    const h = pengendaliAuth(async () => sedia.aplikasi, { daftarAwam: () => buka });
    const hantar = () => h.POST(permintaanPost("/api/auth/sign-up/email", badanDaftarSah()));
    expect((await hantar()).status).toBe(403);
    buka = true;
    expect((await hantar()).status).not.toBe(403);
    buka = false;
    expect((await hantar()).status).toBe(403);
  });
});

describe("pengendaliAuth with sign-up on", () => {
  it("passes a sign-up POST through to better-auth, which creates the user", async () => {
    const terbuka = ciptaAuth(sedia.db, {
      rahsia: rahsiaUjian,
      urlAsas: urlAsasUjian,
      daftarAwam: true,
    });
    const h = pengendaliAuth(async () => terbuka, { daftarAwam: () => true });
    const sebelum = await bilPengguna(sedia.db);
    const res = await h.POST(permintaanPost("/api/auth/sign-up/email", badanDaftarSah()));
    expect(res.status).toBe(200);
    expect(await bilPengguna(sedia.db)).toBe(sebelum + 1);
  });
});

describe("better-auth disableSignUp alone (handler without the wrapper)", () => {
  it("refuses, but with 400 EMAIL_PASSWORD_SIGN_UP_DISABLED, not 403", async () => {
    // Status read from better-auth 1.7.14 `routes/sign-up.mjs`: APIError.from("BAD_REQUEST", { code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" }).
    const sebelum = await bilPengguna(sedia.db);
    const res = await toNextJsHandler(sedia.aplikasi).POST(permintaanPost("/api/auth/sign-up/email", badanDaftarSah()));
    expect(res.status).not.toBe(403);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { code?: string }).code).toBe("EMAIL_PASSWORD_SIGN_UP_DISABLED");
    expect(await bilPengguna(sedia.db)).toBe(sebelum);
  });
});
