// P18 (R9, R6): the QR target of the projector is `<origin>/o/<slug>/hadir/<id>` and nothing else.
// (a) exact shape for any base URL, slug and sesi id of the shapes the app accepts or creates;
// (b) the URL is a function of origin, slug and id only: a kod never appears in it;
// (c) the QR matrix of that URL, at the ECC level and quiet zone the projector page reads from config, decodes (jsqr)
//     to exactly the same URL.
// Slug shape: `slugSah` in packages/teras/src/peranan.ts (3-40 of a-z 0-9 -, no leading or trailing hyphen).
// Sesi id shape: `crypto.randomUUID()` in apps/hadir/src/servis/sesi.ts (`bukaSesi`), a v4 UUID in lower case.

import { slugSah } from "@rangka/teras";
import { nyahkodQr } from "@rangka/teras/ujian/qr";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tetapanQr } from "../konfig";
import { hadTetapanHadir } from "../tetapan/skema";
import { arbAcak } from "../ujian/penjana";
import { janaKod } from "./kod";
import { urlDaftarMasuk } from "./urlDaftar";

const arbSlug = fc.stringMatching(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/);
const arbId = fc.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

/** A base URL and the origin it must reduce to. Ports are never the scheme default, so the origin keeps them as typed. */
const arbAsas = fc
  .record({
    skema: fc.constantFrom("http", "https"),
    host: fc.constantFrom("hadir.contoh.invalid", "kelas.sekolah.invalid", "localhost", "127.0.0.1"),
    port: fc.option(fc.integer({ min: 1024, max: 65535 }), { nil: undefined }),
    jalan: fc.constantFrom("", "/", "/app", "/app/ms/"),
    pertanyaan: fc.constantFrom("", "?x=1", "?kod=123456"),
    serpihan: fc.constantFrom("", "#f", "#kod"),
  })
  .map((r) => {
    const asal = `${r.skema}://${r.host}${r.port === undefined ? "" : `:${r.port}`}`;
    return { asal, asas: `${asal}${r.jalan}${r.pertanyaan}${r.serpihan}` };
  });

/** Maximal runs of digits in a text. */
const larianDigit = (teks: string): string[] => teks.match(/[0-9]+/g) ?? [];

describe("P18 urlDaftarMasuk", () => {
  it("the generators produce the shapes the app accepts", () => {
    fc.assert(
      fc.property(arbSlug, (slug) => slugSah(slug)),
      { numRuns: 200 },
    );
  });

  it("(a) is exactly <origin>/o/<slug>/hadir/<id>: four segments, no query, no fragment", () => {
    fc.assert(
      fc.property(arbAsas, arbSlug, arbId, ({ asal, asas }, slug, id) => {
        const url = urlDaftarMasuk(asas, slug, id);
        expect(url).toBe(`${asal}/o/${slug}/hadir/${id}`);
        const u = new URL(url);
        expect(u.search).toBe("");
        expect(u.hash).toBe("");
        expect(u.pathname.split("/").slice(1)).toEqual(["o", slug, "hadir", id]);
      }),
    );
  });

  it("(b) holds no kod: the URL is a function of origin, slug and id", () => {
    fc.assert(
      fc.property(
        arbAsas,
        arbSlug,
        arbId,
        arbAcak,
        fc.integer({ min: hadTetapanHadir.panjangKod.min, max: hadTetapanHadir.panjangKod.maks }),
        ({ asal, asas }, slug, id, acak, panjang) => {
          const kod = janaKod(panjang, acak.baru());
          // A kod that equals a run of digits already in the origin, slug or id (a port, a hex group of the id) is not
          // a leak: the URL would show that run with or without any kod. Those draws cannot say anything, so skip them.
          fc.pre(!larianDigit(`${asal} ${slug} ${id}`).includes(kod));
          const url = urlDaftarMasuk(asas, slug, id);
          expect(larianDigit(url)).not.toContain(kod);
        },
      ),
    );
  });
});

// jsqr is a slow pure-JS decoder; a loaded CI machine needs more than the default 5 s for one image.
describe("P18 QR of the check-in URL (jsqr)", { timeout: 120_000 }, () => {
  it("(c) decodes to exactly the URL, at the ECC level and quiet zone of the projector page", () => {
    fc.assert(
      fc.property(arbAsas, arbSlug, arbId, ({ asas }, slug, id) => {
        const url = urlDaftarMasuk(asas, slug, id);
        expect(nyahkodQr(url, tetapanQr.ecc, tetapanQr.zonSenyap)).toBe(url);
      }),
      { numRuns: 15 },
    );
  });
});
