// Property test of the demo start handler (demo D1 isolation and D5 reuse, through the handler).
// Two visitors keep one cookie jar each and press either button, with or without their cookie, in any order.
// A reference model of "which tenant does each visitor hold" is compared with the handler after every step.
// Few runs: each start clones a whole template. Invented data only.

import { skema } from "@rangka/teras/pelayan";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { ipBaharu, keahlian, kiraanMula, kukiDariJawapan, sediaMula, slugDari, tetapanUji } from "./mulaUjian";

const MASA = 60_000;
const BIL_LARIAN = 12;
const TEMPLAT_LAIN = "rumah-hantu";

// Four buttons over two templates: the app's default one and a second one a button names.
const butangDemo = [
  { kunci: "admin", peranan: "pentadbir", label: "demo.cubaAdmin" },
  { kunci: "guru", peranan: "staf", label: "demo.cubaGuru" },
  { kunci: "hantu-admin", peranan: "pentadbir", label: "demo.cubaAdmin", templat: TEMPLAT_LAIN },
  { kunci: "hantu-guru", peranan: "staf", label: "demo.cubaGuru", templat: TEMPLAT_LAIN },
] as const;
const peranan = { admin: "pentadbir", guru: "staf", "hantu-admin": "pentadbir", "hantu-guru": "staf" } as const;
const templatButang = { admin: "asal", guru: "asal", "hantu-admin": "lain", "hantu-guru": "lain" } as const;
type Butang = keyof typeof peranan;

interface Langkah {
  pelawat: 0 | 1;
  butang: Butang;
  pakaiKuki: boolean;
}

const arbLangkah: fc.Arbitrary<Langkah> = fc.record({
  pelawat: fc.constantFrom(0, 1),
  butang: fc.constantFrom<Butang>("admin", "guru", "hantu-admin", "hantu-guru"),
  pakaiKuki: fc.boolean(),
});

let s: Awaited<ReturnType<typeof sediaMula>>;

beforeAll(async () => {
  s = await sediaMula({ templatLain: TEMPLAT_LAIN });
  s.tetapan.semasa = tetapanUji({ butang: [...butangDemo] });
}, 120_000);

interface Pelawat {
  kuki: string | null;
  slug: string | null;
  templat: "asal" | "lain" | null;
}

describe("pengendaliMula (property): D1 isolation and D5 reuse against a model", { timeout: MASA }, () => {
  it("reuse needs the same template; no cookie or another template makes a new tenant; visitors never share", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(arbLangkah, { minLength: 1, maxLength: 6 }), async (langkah) => {
        const pelawat: Pelawat[] = [
          { kuki: null, slug: null, templat: null },
          { kuki: null, slug: null, templat: null },
        ];
        const pernah = new Set<string>();

        for (const l of langkah) {
          const aku = pelawat[l.pelawat] as Pelawat;
          const lain = pelawat[l.pelawat === 0 ? 1 : 0] as Pelawat;
          const guna = l.pakaiKuki && aku.kuki !== null;
          // Reuse only for a button of the SAME template as the tenant the cookie holds.
          const gunaSemula = guna && aku.templat === templatButang[l.butang];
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

          if (gunaSemula) {
            // D5: the same tenant, no new organisation or user.
            expect(slug).toBe(aku.slug);
            expect(kini.organisasi).toBe(sebelum.organisasi);
            expect(kini.pengguna).toBe(sebelum.pengguna);
            expect(kini.demoOrganisasi).toBe(sebelum.demoOrganisasi);
          } else {
            // A visitor without a cookie, or pressing a button of another template, gets a tenant nobody had before.
            expect(pernah.has(slug)).toBe(false);
            expect(kini.demoOrganisasi).toBe(sebelum.demoOrganisasi + 1);
            pernah.add(slug);
          }
          aku.kuki = kukiDariJawapan(res);
          aku.slug = slug;
          aku.templat = templatButang[l.butang];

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
