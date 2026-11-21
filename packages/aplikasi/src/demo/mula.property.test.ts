// Property test of the demo start handler (demo D1 isolation and D5 reuse, through the handler).
// Two visitors keep one cookie jar each and press either button, with or without their cookie, in any order.
// A reference model of "which tenant does each visitor hold" is compared with the handler after every step.
// Few runs: each start clones a whole template. Invented data only.

import { skema } from "@rangka/teras/pelayan";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { ipBaharu, keahlian, kiraanMula, kukiDariJawapan, sediaMula, slugDari } from "./mulaUjian";

const MASA = 60_000;
const BIL_LARIAN = 12;

const peranan = { admin: "pentadbir", guru: "staf" } as const;
type Butang = keyof typeof peranan;

interface Langkah {
  pelawat: 0 | 1;
  butang: Butang;
  pakaiKuki: boolean;
}

const arbLangkah: fc.Arbitrary<Langkah> = fc.record({
  pelawat: fc.constantFrom(0, 1),
  butang: fc.constantFrom<Butang>("admin", "guru"),
  pakaiKuki: fc.boolean(),
});

let s: Awaited<ReturnType<typeof sediaMula>>;

beforeAll(async () => {
  s = await sediaMula();
}, 120_000);

interface Pelawat {
  kuki: string | null;
  slug: string | null;
}

describe("pengendaliMula (property): D1 isolation and D5 reuse against a model", { timeout: MASA }, () => {
  it("a cookie keeps its visitor in one tenant, no cookie makes a new one, and two visitors never share", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(arbLangkah, { minLength: 1, maxLength: 6 }), async (langkah) => {
        const pelawat: Pelawat[] = [
          { kuki: null, slug: null },
          { kuki: null, slug: null },
        ];
        const pernah = new Set<string>();

        for (const l of langkah) {
          const aku = pelawat[l.pelawat] as Pelawat;
          const lain = pelawat[l.pelawat === 0 ? 1 : 0] as Pelawat;
          const guna = l.pakaiKuki && aku.kuki !== null;
          const sebelum = await kiraanMula(s.db, false);

          const res = await s.minta({
            butang: l.butang,
            ip: ipBaharu(),
            ...(guna ? { kuki: aku.kuki as string } : {}),
          });
          expect(res.status).toBe(303);
          const slug = slugDari(res);
          expect(slug).not.toBe("");
          const kini = await kiraanMula(s.db, false);

          if (guna) {
            // D5: the same tenant, no new organisation or user.
            expect(slug).toBe(aku.slug);
            expect(kini.organisasi).toBe(sebelum.organisasi);
            expect(kini.pengguna).toBe(sebelum.pengguna);
            expect(kini.demoOrganisasi).toBe(sebelum.demoOrganisasi);
          } else {
            // A visitor without a cookie (or who chose not to send it) gets a tenant nobody had before.
            expect(pernah.has(slug)).toBe(false);
            expect(kini.demoOrganisasi).toBe(sebelum.demoOrganisasi + 1);
            pernah.add(slug);
          }
          aku.kuki = kukiDariJawapan(res);
          aku.slug = slug;

          // The session is the demo user of the button's role, a member of that one tenant only.
          const sesi = await s.sesiDari(aku.kuki);
          const ahli = await keahlian(s.db, sesi?.user.id ?? "");
          expect(ahli).toHaveLength(1);
          expect(ahli[0]?.peranan).toBe(peranan[l.butang]);
          const org = (await s.db.select().from(skema.organisasi)).find((o) => o.id === ahli[0]?.organisasi_id);
          expect(org?.slug).toBe(slug);

          // D1: the two visitors never hold the same tenant.
          if (lain.slug !== null) expect(slug).not.toBe(lain.slug);
        }
      }),
      { numRuns: BIL_LARIAN },
    );
  });
});
