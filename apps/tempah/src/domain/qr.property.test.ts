// Validates P16 (design.md) and R14: the QR URL is the organisation-scoped day-view URL of that sumber and carries
// no query key other than `sumber`.

import fc from "fast-check";
import { describe, it } from "vitest";
import { urlQrSumber } from "./qr";

const arbAsas = fc.constantFrom(
  "https://tempah.contoh.invalid",
  "https://tempah.contoh.invalid/",
  "http://localhost:3101",
  "http://localhost:3101/",
);
const arbSlug = fc.stringMatching(/^[a-z0-9]+(-[a-z0-9]+)*$/);
// Ids include characters that need encoding, so the encoding is exercised, not only uuid.
const arbId = fc.oneof(fc.uuid(), fc.stringMatching(/^[A-Za-z0-9 &=?#%/+_.-]{1,40}$/));

describe("P16: urlQrSumber", () => {
  it("is the day view of that sumber and nothing else", () => {
    fc.assert(
      fc.property(arbAsas, arbSlug, arbId, (asas, slug, id) => {
        const url = urlQrSumber(asas, slug, id);
        const u = new URL(url);
        if (u.origin !== new URL(asas).origin) return false;
        if (u.pathname !== `/o/${slug}`) return false;
        if (u.pathname.includes("//")) return false;
        if (u.hash !== "" || url.includes("#")) return false;
        const kunci = [...u.searchParams.keys()];
        return kunci.length === 1 && kunci[0] === "sumber" && u.searchParams.get("sumber") === id;
      }),
      { numRuns: 200 },
    );
  });
});
