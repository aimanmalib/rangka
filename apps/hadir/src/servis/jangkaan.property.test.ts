// Property P14 through the real services. Validates R5, R7.
// For generated organisations, expected lists (by roles or a chosen subset) and membership or role changes made AFTER
// `bukaSesi` (add a member, remove a member, change a role; written to the teras `ahli` table, not through Hadir code):
// - the `jangkaan` rows of the sesi are unchanged;
// - a current member off the list who checks in gets `dijangka = false` and counts in neither x nor y (only as an extra);
// - a current member on the list gets `dijangka = true`, so x counts them and y stays the size of the snapshot;
// - a removed member and a user who was never a member are refused with `RalatAkses` and leave no row.

import { type Peranan, peranan } from "@rangka/teras";
import { RalatAkses, skema } from "@rangka/teras/pelayan";
import { buatPengguna } from "@rangka/teras/ujian";
import { and, eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { barisKehadiran, daftar } from "../ujian/bantuDaftar";
import { denganDb, orangBaru } from "../ujian/bantuProperti";
import { HAD_TAJUK, idJangkaan } from "../ujian/bantuSesi";
import { buatOrganisasi, type OrganisasiContoh } from "../ujian/fixture";
import { arbAcak, arbAhli, arbMula } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import { bacaDenyut } from "./denyut";
import { bukaSesi, type PilihanJangkaan } from "./sesi";
import { simpanTetapanHadir } from "./tetapan";

vi.setConfig({ testTimeout: 120_000 });

type Ubah =
  | { tipe: "tambah"; peranan: Peranan }
  | { tipe: "buang"; idx: number }
  | { tipe: "tukar"; idx: number; peranan: Peranan };

const arbPeranan = fc.constantFrom(...peranan);
const arbUbah: fc.Arbitrary<Ubah> = fc.oneof(
  fc.record({ tipe: fc.constant("tambah" as const), peranan: arbPeranan }),
  fc.record({ tipe: fc.constant("buang" as const), idx: fc.nat({ max: 9 }) }),
  fc.record({ tipe: fc.constant("tukar" as const), idx: fc.nat({ max: 9 }), peranan: arbPeranan }),
);

const arbKes = fc.record({
  setelan: arbSetelanDb,
  mula: arbMula,
  benih: arbAcak,
  ahli: arbAhli,
  // Roles (omitted: the setting) or a chosen subset, as indexes into the members.
  mod: fc.oneof(
    fc.record({
      jenis: fc.constant("peranan" as const),
      peranan: fc.option(fc.subarray([...peranan], { minLength: 1 }), { nil: undefined }),
    }),
    fc.record({ jenis: fc.constant("pilihan" as const), idx: fc.uniqueArray(fc.nat({ max: 4 }), { maxLength: 5 }) }),
  ),
  ubah: fc.array(arbUbah, { minLength: 1, maxLength: 8 }),
});

describe("P14 the expected list is a snapshot", () => {
  it("survives membership and role changes, counts off-list people as extras, and refuses non-members", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async ({ setelan, mula, benih, ahli, mod, ubah }) => {
        await denganDb(async (db) => {
          const orgId = "org-p14";
          await buatOrganisasi(db, orgId);
          const pembuka = await orangBaru(db, orgId, "pembuka", "staf");
          for (const a of ahli) await orangBaru(db, orgId, a.id, a.peranan);
          await buatPengguna(db, "orang-luar");
          const o: OrganisasiContoh = {
            id: orgId,
            slug: "",
            pentadbir: "pentadbir",
            staf: pembuka,
            pengguna: ["", ""],
          };
          await orangBaru(db, orgId, "pentadbir", "pentadbir");
          const simpan = await simpanTetapanHadir(db, {
            organisasiId: orgId,
            aktorId: "pentadbir",
            data: setelan,
            sekarang: new Date(0),
          });
          expect(simpan.ok).toBe(true);

          const jangkaan: PilihanJangkaan =
            mod.jenis === "peranan"
              ? mod.peranan === undefined
                ? {}
                : { peranan: mod.peranan }
              : { pengguna: mod.idx.filter((i) => i < ahli.length).map((i) => ahli[i]?.id ?? "") };
          const buka = await bukaSesi(db, {
            id: "s1",
            organisasiId: orgId,
            aktorId: pembuka,
            tajuk: "Mesyuarat",
            jenis: setelan.jenisSesi[0]?.kunci ?? "",
            jangkaan,
            sekarang: mula,
            panjangTajukMaks: HAD_TAJUK,
          });
          expect(buka.ok).toBe(true);
          const snapshot = await idJangkaan(db, "s1");

          // Changes after the open, straight on the teras membership table.
          const ahliIds = ahli.map((a) => a.id);
          const dibuang = new Set<string>();
          for (const [k, u] of ubah.entries()) {
            if (u.tipe === "tambah") ahliIds.push(await orangBaru(db, orgId, `baru-${k}`, u.peranan));
            else {
              const id = ahliIds[u.idx % ahliIds.length] ?? "";
              const di = and(eq(skema.ahli.organisasi_id, orgId), eq(skema.ahli.pengguna_id, id));
              if (u.tipe === "buang") {
                await db.delete(skema.ahli).where(di);
                dibuang.add(id);
              } else await db.update(skema.ahli).set({ peranan: u.peranan }).where(di);
            }
          }
          expect(await idJangkaan(db, "s1")).toEqual(snapshot);

          const acak = benih.baru();
          const d = await bacaDenyut(db, { organisasiId: orgId, aktorId: pembuka, sesiId: "s1", sekarang: mula, acak });
          const kod = d.ok && d.denyut.keadaan === "dibuka" ? d.denyut.kod : "";
          const senarai = new Set(snapshot);
          let x = 0;
          let tambahan = 0;
          for (const id of [pembuka, "pentadbir", ...ahliIds]) {
            if (dibuang.has(id)) {
              await expect(daftar(db, o, { aktorId: id, kod, sekarang: mula, acak })).rejects.toBeInstanceOf(
                RalatAkses,
              );
              continue;
            }
            const h = await daftar(db, o, { aktorId: id, kod, sekarang: mula, acak });
            expect(h).toMatchObject({ ok: true, sudahHadir: false, dijangka: senarai.has(id) });
            if (senarai.has(id)) x += 1;
            else tambahan += 1;
          }
          await expect(daftar(db, o, { aktorId: "orang-luar", kod, sekarang: mula, acak })).rejects.toBeInstanceOf(
            RalatAkses,
          );

          const ids = (await barisKehadiran(db, "s1")).map((b) => b.pengguna_id);
          expect(ids.some((id) => dibuang.has(id) || id === "orang-luar")).toBe(false);
          const akhir = await bacaDenyut(db, {
            organisasiId: orgId,
            aktorId: pembuka,
            sesiId: "s1",
            sekarang: mula,
            acak,
          });
          expect(akhir.ok && akhir.denyut.kiraan).toEqual({ x, y: snapshot.length, tambahan });
        });
      }),
      { numRuns: 20 },
    );
  });
});
