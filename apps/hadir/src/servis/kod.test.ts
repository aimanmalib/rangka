import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { kodTetingkap } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { bilKod, salinanOrg, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, masukkanSesi, sediakanDuaOrganisasi, tetapanHadirContoh } from "../ujian/fixture";
import { bacaKod, pastikanKod } from "./kod";
import type { DbTulis, RekodSesi } from "./sesiTutup";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

// The sesi's own snapshot is what counts: these values are chosen here, not read from the defaults.
const PANJANG_KOD = 4;
const SAAT_PUTARAN = 30;
const setelan = tetapanHadirContoh({ panjangKod: PANJANG_KOD, saatPutaran: SAAT_PUTARAN });

const buatSesi = (id = "s1", organisasiId = d.a.id, pembukaId = d.a.staf): Promise<RekodSesi> =>
  masukkanSesi(db, { id, organisasiId, pembukaId, mula: T, setelan });

/** A deterministic random source: the given values in order, then the last one forever. Counts its calls. */
function urut(...nilai: number[]) {
  let i = 0;
  const acak = (_maks: number): number => nilai[Math.min(i++, nilai.length - 1)] ?? 0;
  return Object.assign(acak, { dipanggil: () => i });
}

const simpan = (sesi: RekodSesi, tetingkap: number, kod: string) =>
  db.insert(kodTetingkap).values({
    sesi_id: sesi.id,
    tetingkap,
    organisasi_id: sesi.organisasi_id,
    bermula_pada: T + tetingkap * SAAT_PUTARAN * 1000,
    kod,
    dicipta_pada: T,
  });

const barisKod = (sesiId: string) =>
  db.select().from(kodTetingkap).where(eq(kodTetingkap.sesi_id, sesiId)).orderBy(kodTetingkap.tetingkap);

describe("pastikanKod", () => {
  it("creates one row of the sesi's code length, leading zeros kept, with the window start", async () => {
    const sesi = await buatSesi();
    const kod = await pastikanKod(db, sesi, 2, urut(7));
    expect(kod).toBe("0007");
    expect(kod).toHaveLength(sesi.panjang_kod);
    const baris = await barisKod(sesi.id);
    expect(baris).toEqual([
      {
        sesi_id: sesi.id,
        tetingkap: 2,
        organisasi_id: d.a.id,
        bermula_pada: T + 2 * sesi.saat_putaran * 1000,
        kod: "0007",
        dicipta_pada: T + 2 * sesi.saat_putaran * 1000,
      },
    ]);
  });

  it("stamps dicipta_pada with the clock the caller passes", async () => {
    const sesi = await buatSesi();
    await pastikanKod(db, sesi, 0, urut(1), T + 1234);
    expect((await barisKod(sesi.id))[0]?.dicipta_pada).toBe(T + 1234);
  });

  it("a second call for the same window returns the same kod, draws nothing and writes nothing", async () => {
    const sesi = await buatSesi();
    const pertama = await pastikanKod(db, sesi, 1, urut(42));
    const kedua = urut(9999);
    expect(await pastikanKod(db, sesi, 1, kedua)).toBe(pertama);
    expect(kedua.dipanggil()).toBe(0);
    expect(await bilKod(db, sesi.id)).toBe(1);
  });

  it("returns a row that already exists even when the draw would differ", async () => {
    const sesi = await buatSesi();
    await simpan(sesi, 3, "1234");
    const acak = urut(5555);
    expect(await pastikanKod(db, sesi, 3, acak)).toBe("1234");
    expect(acak.dipanggil()).toBe(0);
  });

  it("layer 3: when the read misses but another writer already stored the row, the stored kod wins over the local draw", async () => {
    const sesi = await buatSesi();
    await simpan(sesi, 3, "1234");
    // A writer that skipped layer 2: its first SELECT (the hit check) reports a miss although the row exists.
    let pilihan = 0;
    const butaSekali = new Proxy(db, {
      get(sasaran, nama, penerima) {
        if (nama !== "select") return Reflect.get(sasaran, nama, penerima);
        return (...arg: unknown[]) => {
          pilihan += 1;
          if (pilihan > 1) return (sasaran.select as (...a: unknown[]) => unknown).apply(sasaran, arg);
          return { from: () => ({ where: () => ({ limit: async () => [] }) }) };
        };
      },
    }) as unknown as DbTulis;
    const acak = urut(5555);
    expect(await pastikanKod(butaSekali, sesi, 3, acak)).toBe("1234");
    expect(acak.dipanggil()).toBeGreaterThan(0); // it did draw, and lost
    expect(await barisKod(sesi.id)).toHaveLength(1);
    expect((await barisKod(sesi.id))[0]?.kod).toBe("1234");
  });

  it("redraws while the draw equals the stored kod of window n-1 or n+1", async () => {
    const sesi = await buatSesi();
    await simpan(sesi, 4, "0005");
    await simpan(sesi, 6, "0009");
    const acak = urut(5, 9, 5, 3);
    expect(await pastikanKod(db, sesi, 5, acak)).toBe("0003");
    expect(acak.dipanggil()).toBe(4);
  });

  it("windows created out of order (n+1 before n) still differ from both neighbours", async () => {
    const sesi = await buatSesi();
    await pastikanKod(db, sesi, 3, urut(1));
    await pastikanKod(db, sesi, 1, urut(1));
    expect(await pastikanKod(db, sesi, 2, urut(1, 1, 4))).toBe("0004");
    const baris = await barisKod(sesi.id);
    expect(baris.map((b) => b.tetingkap)).toEqual([1, 2, 3]);
    for (let i = 1; i < baris.length; i++) expect(baris[i]?.kod).not.toBe(baris[i - 1]?.kod);
  });

  it("is scoped to its sesi and organisation", async () => {
    const a1 = await buatSesi("a1");
    const a2 = await buatSesi("a2");
    const b1 = await buatSesi("b1", d.b.id, d.b.staf);
    const sebelumB = await salinanOrg(db, d.b.id);

    await pastikanKod(db, a1, 0, urut(11));
    expect(await bacaKod(db, a2, 0)).toBeNull();
    expect(await bacaKod(db, { id: a1.id, organisasi_id: d.b.id }, 0)).toBeNull();
    expect(await bacaKod(db, b1, 0)).toBeNull();
    expect(await pastikanKod(db, a2, 0, urut(22))).toBe("0022");
    expect(await bacaKod(db, a1, 0)).toBe("0011");
    expect(await salinanOrg(db, d.b.id)).toBe(sebelumB);
  });

  it("refuses to create a window below 0, a non-integer window, or a code for a sesi that is not open", async () => {
    const sesi = await buatSesi();
    await expect(pastikanKod(db, sesi, -1, urut(1))).rejects.toThrow(RangeError);
    await expect(pastikanKod(db, sesi, 1.5, urut(1))).rejects.toThrow(RangeError);
    await expect(pastikanKod(db, { ...sesi, status: "ditutup" }, 0, urut(1))).rejects.toThrow();
    expect(await bilKod(db, sesi.id)).toBe(0);
  });
});

describe("bacaKod", () => {
  it("returns null on a miss and never writes", async () => {
    const sesi = await buatSesi();
    const sebelum = await salinanOrg(db, d.a.id);
    expect(await bacaKod(db, sesi, 0)).toBeNull();
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("returns the stored kod of exactly that window", async () => {
    const sesi = await buatSesi();
    await simpan(sesi, 0, "1111");
    await simpan(sesi, 1, "2222");
    expect(await bacaKod(db, sesi, 1)).toBe("2222");
    const [r] = await db
      .select()
      .from(kodTetingkap)
      .where(and(eq(kodTetingkap.sesi_id, sesi.id), eq(kodTetingkap.tetingkap, 0)));
    expect(r?.kod).toBe("1111");
  });
});
