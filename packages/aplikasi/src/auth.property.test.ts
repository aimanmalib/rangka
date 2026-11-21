// D7 (demo design): sign-up refused. Validates demo R6.
// For all bodies and path variants under /api/auth/sign-up, while the setting is off the response is 403 with the
// translated key, and no `pengguna` row is added. Sign-in of the seeded account is covered in auth.test.ts.

import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { pengendaliAuth } from "./auth";
import { badanDaftarSah, bilPengguna, permintaanPost, sediaAuthUjian } from "./authUjian";

type Sedia = Awaited<ReturnType<typeof sediaAuthUjian>>;
let sedia: Sedia;

beforeAll(async () => {
  sedia = await sediaAuthUjian();
});

// Spellings of a path under /api/auth/sign-up: case, trailing and double slashes, percent-encoding (also twice), dot segments.
const jalanDaftar = fc.constantFrom(
  "/api/auth/sign-up",
  "/api/auth/sign-up/",
  "/api/auth/sign-up/email",
  "/api/auth/sign-up/email/",
  "/API/AUTH/SIGN-UP/EMAIL",
  "/Api/Auth/Sign-Up/Email",
  "/api/auth/sign%2Dup/email",
  "/api/auth/sign%2dup/email",
  "/api/auth/sign%252Dup/email",
  "/api/auth/sign-up%2Femail",
  "/api/auth/sign-up//email",
  "//api//auth//sign-up/email",
  "/api/auth/./sign-up/email",
  "/api/auth/x/../sign-up/email",
  "/api/auth/sign-up/anything/else",
);
const pertanyaan = fc.constantFrom("", "?a=1", "?callbackURL=%2Fms", "?x=%00");

// Bodies: valid, empty, not JSON, JSON of the wrong shape, a huge name.
const badan = fc.oneof(
  fc.constant("").map(() => badanDaftarSah()),
  fc.constant(""),
  fc.constant("{}"),
  fc.string({ maxLength: 200 }),
  fc.json(),
  fc
    .nat({ max: 3 })
    .map((k) => JSON.stringify({ name: "x".repeat(60_000 + k), email: "besar@contoh.test", password: "KataLaluan8!" })),
);

describe("D7 sign-up refused while the setting is off", () => {
  it("answers 403 with the key and adds no user, for every body and path variant", { timeout: 30_000 }, async () => {
    const h = pengendaliAuth(async () => sedia.aplikasi, { daftarAwam: () => false });
    await fc.assert(
      fc.asyncProperty(jalanDaftar, pertanyaan, badan, async (jalan, tanya, isi) => {
        const sebelum = await bilPengguna(sedia.db);
        const res = await h.POST(permintaanPost(`${jalan}${tanya}`, isi));
        expect(res.status).toBe(403);
        expect(res.headers.get("content-type")).toBe("application/json");
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({ ralat: "ralat.demo.daftarTutup" });
        expect(await bilPengguna(sedia.db)).toBe(sebelum);
      }),
      { numRuns: 30 },
    );
  });
});
