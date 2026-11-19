// Property P15, service half, through the real services. Validates R10.
// Entry points: bukaSesi, tutupSesi, bacaDenyut, bacaSesiPaparan, kiraanHadirSesi, senaraiAhli, senaraiKehadiran,
// kehadiranSaya (`lihatSendiri`, open to every role), tandaManual, batalManual, simpanTetapanHadir.
// For every role and for a sesi the actor opened or one somebody else opened, each entry point throws `RalatAkses` exactly
// when the R10 oracle says no, and a refusal writes nothing: no sesi, no kode, no audit row, the sesi stays `dibuka` and the
// settings are unchanged. A pengguna's `senaraiSesi` never holds a closed sesi or one that has not started.
// The oracle is a literal list of who may do what (no import of `matriks`). Small `numRuns`: each run builds a database.

import { type Peranan, peranan } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { denganDb } from "../ujian/bantuProperti";
import { bilSesi, MINIT, paramBuka, salinanOrg, T, tetapanBerlainan } from "../ujian/bantuSesi";
import { masukkanSesi, type OrganisasiContoh, sediakanDuaOrganisasi, tetapanHadirContoh } from "../ujian/fixture";
import { senaraiAhli } from "./ahli";
import { bacaDenyut } from "./denyut";
import { batalManual, kehadiranSaya, senaraiKehadiran, tandaManual } from "./kehadiran";
import { kiraanHadirSesi } from "./kiraanSenarai";
import { bukaSesi, tutupSesi } from "./sesi";
import { bacaSesiPaparan, senaraiSesi } from "./sesiBaca";
import { bacaTetapanHadir, simpanTetapanHadir } from "./tetapan";

vi.setConfig({ testTimeout: 120_000 });

/** R10 in words: roles that may do it on any sesi, and roles that may do it only on a sesi they opened. */
const SEMUA = {
  bukaSesi: ["pentadbir", "staf"],
  tutupSesi: ["pentadbir"],
  paparKod: ["pentadbir"],
  lihatSenarai: ["pentadbir", "staf"],
  lihatSendiri: ["pentadbir", "staf", "pengguna"],
  urusTetapan: ["pentadbir"],
  tandaManual: ["pentadbir"],
} as const;
const SENDIRI = { tutupSesi: ["staf"], paparKod: ["staf"], tandaManual: ["staf"] } as const;

const dibenarkan = (tindakan: keyof typeof SEMUA, p: Peranan, milik: boolean): boolean =>
  (SEMUA[tindakan] as readonly string[]).includes(p) ||
  (milik && ((SENDIRI as Record<string, readonly string[]>)[tindakan]?.includes(p) ?? false));

const aktorPeranan = (o: OrganisasiContoh, p: Peranan): string =>
  p === "pentadbir" ? o.pentadbir : p === "staf" ? o.staf : o.pengguna[0];

/** Somebody who is not `p` and may open a sesi, so the sesi belongs to another user. */
const pembukaLain = (o: OrganisasiContoh, p: Peranan): string => (p === "staf" ? o.pentadbir : o.staf);

const arbKes = fc.record({ p: fc.constantFrom(...peranan), milik: fc.boolean() });
const SEKARANG = T + MINIT;

async function tolak(kerja: () => Promise<unknown>): Promise<boolean> {
  try {
    await kerja();
    return false;
  } catch (e) {
    if (e instanceof RalatAkses) return true;
    throw e;
  }
}

describe("P15 each entry point refuses exactly what R10 refuses, and a refusal writes nothing", () => {
  it("bukaSesi, tutupSesi, bacaDenyut, bacaSesiPaparan, kiraanHadirSesi, senaraiAhli, simpanTetapanHadir", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async ({ p, milik }) => {
        await denganDb(async (db) => {
          const { a: o } = await sediakanDuaOrganisasi(db);
          const aktorId = aktorPeranan(o, p);
          const pembukaId = milik ? aktorId : pembukaLain(o, p);
          await masukkanSesi(db, { id: "s1", organisasiId: o.id, pembukaId, mula: T });
          const asas = { organisasiId: o.id, aktorId, sesiId: "s1", sekarang: SEKARANG };
          const tetapanLama = await bacaTetapanHadir(db, o.id);

          const kes: { nama: string; tindakan: keyof typeof SEMUA; milik: boolean; jalan: () => Promise<unknown> }[] = [
            {
              nama: "bukaSesi",
              tindakan: "bukaSesi",
              milik: false,
              jalan: () => bukaSesi(db, paramBuka(o, { aktorId, id: "baru", sekarang: SEKARANG })),
            },
            { nama: "tutupSesi", tindakan: "tutupSesi", milik, jalan: () => tutupSesi(db, asas) },
            { nama: "bacaDenyut", tindakan: "paparKod", milik, jalan: () => bacaDenyut(db, asas) },
            { nama: "bacaSesiPaparan", tindakan: "paparKod", milik, jalan: () => bacaSesiPaparan(db, asas) },
            {
              nama: "kiraanHadirSesi",
              tindakan: "lihatSenarai",
              milik: false,
              jalan: () => kiraanHadirSesi(db, { organisasiId: o.id, aktorId, sesiIds: ["s1"] }),
            },
            {
              nama: "senaraiAhli",
              tindakan: "bukaSesi",
              milik: false,
              jalan: () => senaraiAhli(db, { organisasiId: o.id, aktorId }),
            },
            {
              nama: "senaraiKehadiran",
              tindakan: "lihatSenarai",
              milik: false,
              jalan: () => senaraiKehadiran(db, asas),
            },
            {
              nama: "kehadiranSaya",
              tindakan: "lihatSendiri",
              milik: false,
              jalan: () => kehadiranSaya(db, { organisasiId: o.id, aktorId, sekarang: SEKARANG, had: 10 }),
            },
            {
              nama: "tandaManual",
              tindakan: "tandaManual",
              milik,
              jalan: () => tandaManual(db, { ...asas, penggunaId: o.pengguna[1] }),
            },
            {
              nama: "batalManual",
              tindakan: "tandaManual",
              milik,
              jalan: () => batalManual(db, { ...asas, penggunaId: o.pengguna[1] }),
            },
            {
              nama: "simpanTetapanHadir",
              tindakan: "urusTetapan",
              milik: false,
              jalan: () =>
                simpanTetapanHadir(db, {
                  organisasiId: o.id,
                  aktorId,
                  data: tetapanBerlainan(tetapanHadirContoh()),
                  sekarang: new Date(T),
                }),
            },
          ];

          for (const k of kes) {
            const sebelum = await salinanOrg(db, o.id);
            const ditolak = await tolak(k.jalan);
            const jangka = !dibenarkan(k.tindakan, p, k.milik);
            expect(ditolak, `${p} ${milik ? "own" : "other"} ${k.nama}`).toBe(jangka);
            if (ditolak) {
              expect(await salinanOrg(db, o.id), `${k.nama} wrote on refusal`).toBe(sebelum);
              expect(await bacaTetapanHadir(db, o.id)).toEqual(tetapanLama);
            }
          }
        });
      }),
      { numRuns: 20 },
    );
  });

  it("a refused tutupSesi leaves the sesi open, and a refused bukaSesi creates no sesi and no audit row", async () => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom<Peranan>("pengguna", "staf"), async (p) => {
        await denganDb(async (db) => {
          const { a: o } = await sediakanDuaOrganisasi(db);
          const aktorId = aktorPeranan(o, p);
          await masukkanSesi(db, { id: "s1", organisasiId: o.id, pembukaId: o.pentadbir, mula: T });
          const sebelum = await salinanOrg(db, o.id);

          expect(
            await tolak(() => tutupSesi(db, { organisasiId: o.id, aktorId, sesiId: "s1", sekarang: SEKARANG })),
          ).toBe(true);
          if (p === "pengguna") {
            expect(await tolak(() => bukaSesi(db, paramBuka(o, { aktorId, id: "baru", sekarang: SEKARANG })))).toBe(
              true,
            );
            expect(await bilSesi(db)).toBe(1);
          }
          expect(await salinanOrg(db, o.id)).toBe(sebelum);
        });
      }),
      { numRuns: 10 },
    );
  });
});

describe("P15 a pengguna's senaraiSesi", () => {
  const arbJenis = fc.constantFrom("buka", "tutup", "belum", "luput");

  it("never holds a closed sesi, an expired one or one that has not started; staf and pentadbir get every sesi", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(arbJenis, { minLength: 0, maxLength: 6 }), async (jenis) => {
        await denganDb(async (db) => {
          const { a: o } = await sediakanDuaOrganisasi(db);
          const dibuka: string[] = [];
          for (const [i, j] of jenis.entries()) {
            const id = `s${i}`;
            const asas = { id, organisasiId: o.id, pembukaId: o.staf };
            if (j === "buka") {
              await masukkanSesi(db, { ...asas, mula: T, panjangMinit: 60 });
              dibuka.push(id);
            } else if (j === "tutup") await masukkanSesi(db, { ...asas, mula: T - 5 * MINIT, tamat: T });
            else if (j === "belum") await masukkanSesi(db, { ...asas, mula: T + 600 * MINIT, panjangMinit: 60 });
            else await masukkanSesi(db, { ...asas, mula: T - 600 * MINIT, panjangMinit: 10 });
          }

          const sebagai = (aktorId: string, had?: number) =>
            senaraiSesi(db, { organisasiId: o.id, aktorId, sekarang: SEKARANG, ...(had === undefined ? {} : { had }) });
          const lihatPengguna = await sebagai(o.pengguna[0]);
          expect(lihatPengguna.map((b) => b.id).sort()).toEqual([...dibuka].sort());
          expect(lihatPengguna.every((b) => b.keadaan.jenis === "dibuka" && b.mula <= SEKARANG)).toBe(true);
          expect((await sebagai(o.staf)).length).toBe(jenis.length);
          expect((await sebagai(o.pentadbir)).length).toBe(jenis.length);
          // The row cap applies after the filter, so closed sesi never use it up.
          expect((await sebagai(o.pengguna[0], 1)).length).toBe(Math.min(1, dibuka.length));
        });
      }),
      { numRuns: 15 },
    );
  });
});
