import { peranan } from "@rangka/teras";
import { zonUjian } from "@rangka/teras/ujian";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { binaSkemaTetapanHadir, skemaHadTetapanHadir } from "../tetapan/skema";
import {
  arbAcak,
  arbAhli,
  arbHad,
  arbKodTaip,
  arbMula,
  arbOperasi,
  arbSelang,
  arbSetelanDenganHad,
  arbZon,
  benihAcak,
  binaAcak,
  jenisOperasi,
  type Operasi,
  peralihanJamUjian,
} from "./penjana";

const sampel = <T>(arb: fc.Arbitrary<T>, n = 300): T[] => fc.sample(arb, { numRuns: n, seed: 20301 });

describe("arbSetelan", () => {
  it("draws bounds that the bounds schema accepts", () => {
    fc.assert(
      fc.property(arbHad, (had) => {
        expect(skemaHadTetapanHadir.safeParse(had).success).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it("draws settings that pass the schema built from the bounds they came from, inside those bounds", () => {
    fc.assert(
      fc.property(arbSetelanDenganHad, ({ had, setelan }) => {
        expect(binaSkemaTetapanHadir(had).safeParse(setelan).success).toBe(true);
        for (const k of Object.keys(had) as Array<keyof typeof had>) {
          expect(setelan[k]).toBeGreaterThanOrEqual(had[k].min);
          expect(setelan[k]).toBeLessThanOrEqual(had[k].maks);
        }
        expect([0, 1]).toContain(setelan.grace);
        expect(new Set(setelan.jenisSesi.map((j) => j.kunci)).size).toBe(setelan.jenisSesi.length);
      }),
      { numRuns: 100 },
    );
  });

  it("reaches both ends of a bound and varies the code length", () => {
    const nilai = sampel(arbSetelanDenganHad, 150);
    expect(nilai.some(({ had, setelan }) => setelan.panjangKod === had.panjangKod.min)).toBe(true);
    expect(nilai.some(({ had, setelan }) => setelan.panjangKod === had.panjangKod.maks)).toBe(true);
    expect(new Set(nilai.map((x) => x.setelan.panjangKod)).size).toBeGreaterThan(3);
    expect(new Set(nilai.map((x) => x.setelan.grace))).toEqual(new Set([0, 1]));
  });
});

describe("arbMula and arbZon", () => {
  it("uses zones that exist and clock changes that really change the offset", () => {
    const ofset = (zon: string, t: number) =>
      new Intl.DateTimeFormat("en-US", { timeZone: zon, timeZoneName: "longOffset" })
        .formatToParts(new Date(t))
        .find((p) => p.type === "timeZoneName")?.value;
    for (const { zon, instan } of peralihanJamUjian) {
      expect(zonUjian).toContain(zon);
      expect(ofset(zon, instan - 1), `${zon} at ${new Date(instan).toISOString()}`).not.toBe(ofset(zon, instan));
    }
    expect(sampel(arbZon).every((z) => (zonUjian as readonly string[]).includes(z))).toBe(true);
  });

  it("draws instants across several years, many of them within three hours of a clock change", () => {
    const nilai = sampel(arbMula, 400);
    const dekat = nilai.filter((m) => peralihanJamUjian.some((p) => Math.abs(m - p.instan) <= 3 * 3_600_000));
    expect(dekat.length).toBeGreaterThan(40);
    expect(nilai.length - dekat.length).toBeGreaterThan(100);
    expect(Math.max(...nilai) - Math.min(...nilai)).toBeGreaterThan(5 * 365 * 86_400_000);
  });
});

describe("arbSelang", () => {
  it("hits 0, exact window edges and one ms either side of an edge", () => {
    const putaran = 30;
    const tetingkap = putaran * 1000;
    const nilai = new Set(sampel(arbSelang(putaran)));
    expect(nilai.has(0)).toBe(true);
    const tepi = [...nilai].filter((v) => v > 0 && v % tetingkap === 0);
    expect(tepi.length).toBeGreaterThan(0);
    expect([...nilai].some((v) => v > 0 && (v + 1) % tetingkap === 0)).toBe(true);
    expect([...nilai].some((v) => v > 1 && (v - 1) % tetingkap === 0)).toBe(true);
    expect(nilai.has(-1)).toBe(true);
  });

  it("scales with the rotation it is given", () => {
    for (const putaran of [1, 45, 600]) {
      const nilai = sampel(arbSelang(putaran), 100);
      expect(nilai.every((v) => v >= -putaran * 1000 && v <= 12 * putaran * 1000 + 1)).toBe(true);
    }
  });
});

describe("arbAcak", () => {
  it("gives the same sequence for one seed and a different one for another", () => {
    const urut = (b: ReturnType<typeof benihAcak>) => {
      const a = b.baru();
      return Array.from({ length: 20 }, () => a(10 ** 9));
    };
    fc.assert(
      fc.property(arbAcak, (b) => {
        expect(urut(b)).toEqual(urut(b));
        expect(urut(b)).toEqual(urut(benihAcak(b.benih)));
      }),
      { numRuns: 50 },
    );
    expect(urut(benihAcak(1))).not.toEqual(urut(benihAcak(2)));
  });

  it("stays in [0, maks) for small and very large ranges, and never calls Math.random", () => {
    const rawak = vi.spyOn(Math, "random");
    try {
      for (const maks of [1, 2, 10, 10 ** 6, 10 ** 12, 2 ** 47]) {
        const acak = binaAcak(99);
        for (let i = 0; i < 200; i++) {
          const v = acak(maks);
          expect(Number.isInteger(v) && v >= 0 && v < maks).toBe(true);
        }
      }
      expect(() => binaAcak(1)(0)).toThrow(RangeError);
      expect(rawak).not.toHaveBeenCalled();
    } finally {
      rawak.mockRestore();
    }
  });

  it("covers the range roughly evenly", () => {
    const acak = binaAcak(5);
    const bakul = new Array<number>(10).fill(0);
    for (let i = 0; i < 2000; i++) {
      const k = acak(10);
      bakul[k] = (bakul[k] ?? 0) + 1;
    }
    expect(Math.min(...bakul)).toBeGreaterThan(120);
    expect(Math.max(...bakul)).toBeLessThan(280);
  });
});

describe("arbAhli", () => {
  it("draws two to five members with distinct ids, valid roles, and a staf or pentadbir first", () => {
    fc.assert(
      fc.property(arbAhli, (orang) => {
        expect(orang.length).toBeGreaterThanOrEqual(2);
        expect(orang.length).toBeLessThanOrEqual(5);
        expect(new Set(orang.map((o) => o.id)).size).toBe(orang.length);
        expect(orang.every((o) => peranan.includes(o.peranan))).toBe(true);
        expect(["staf", "pentadbir"]).toContain(orang[0]?.peranan);
      }),
      { numRuns: 100 },
    );
  });

  it("draws every role over a run", () => {
    expect(new Set(sampel(arbAhli).flatMap((l) => l.map((o) => o.peranan)))).toEqual(new Set(peranan));
  });
});

describe("arbKodTaip", () => {
  const panjang = 6; // a test value, not a default
  const nilai = sampel(arbKodTaip(panjang), 500);

  it("draws right-length digits, with and without leading zeros", () => {
    const betul = nilai.filter((v) => /^[0-9]+$/.test(v) && v.length === panjang);
    expect(betul.length).toBeGreaterThan(50);
    expect(betul.some((v) => v.startsWith("0"))).toBe(true);
    expect(betul.some((v) => !v.startsWith("0"))).toBe(true);
  });

  it("draws wrong lengths, non-digits, a bad character among digits, and the empty string", () => {
    expect(nilai.some((v) => /^[0-9]+$/.test(v) && v.length !== panjang && v.length > 0)).toBe(true);
    expect(nilai.some((v) => v.length > 0 && !/^[0-9]+$/.test(v) && !/[0-9]/.test(v))).toBe(true);
    expect(nilai.some((v) => /[0-9]/.test(v) && !/^[0-9]+$/.test(v))).toBe(true);
    expect(nilai).toContain("");
  });

  it("works for a code length of 1", () => {
    expect(sampel(arbKodTaip(1), 200).length).toBe(200);
  });
});

describe("arbOperasi", () => {
  const lajur = sampel(arbOperasi({ panjangKod: 6 }), 100);
  const semua = lajur.flat();

  it("draws every kind of operation, every code choice and every clock step", () => {
    expect(new Set(semua.map((o) => o.jenis))).toEqual(new Set(jenisOperasi));
    const daftar = semua.filter((o): o is Extract<Operasi, { jenis: "daftar" }> => o.jenis === "daftar");
    expect(new Set(daftar.map((o) => o.kod.tipe))).toEqual(new Set(["semasa", "sebelum", "lebihLama", "taip"]));
    const maju = semua.filter((o): o is Extract<Operasi, { jenis: "majuMasa" }> => o.jenis === "majuMasa");
    expect(new Set(maju.map((o) => o.maju.tipe))).toEqual(
      new Set(["ms", "minit", "tetingkap", "kePinggir", "kePenghujung"]),
    );
  });

  it("repeats a person within one list and uses a person outside the organisation", () => {
    const berulang = lajur.some((ops) => {
      const orang = ops.flatMap((o) => (o.jenis === "daftar" ? [o.orang] : []));
      return new Set(orang).size < orang.length;
    });
    expect(berulang).toBe(true);
    expect(semua.some((o) => o.jenis === "daftar" && o.orang === "luar")).toBe(true);
  });

  it("keeps people and sesi in the small pools and carries no literal kod outside `taip`", () => {
    for (const o of semua) {
      if (o.jenis !== "majuMasa" && o.jenis !== "tutup") {
        const r = o.jenis === "daftar" ? o.orang : o.sasaran;
        expect(r === "luar" || (r >= 0 && r < 3)).toBe(true);
      }
      if (o.jenis !== "majuMasa") expect(o.sesi).toBeLessThan(2);
      if (o.jenis === "daftar" && o.kod.tipe !== "taip") expect(Object.keys(o.kod)).toEqual(["tipe"]);
    }
  });

  it("respects the pool sizes and the length bound it is given", () => {
    const kecil = sampel(arbOperasi({ panjangKod: 4, bilOrang: 1, bilSesi: 1, panjangMaks: 3 }), 100);
    expect(kecil.every((ops) => ops.length >= 1 && ops.length <= 3)).toBe(true);
    expect(kecil.flat().every((o) => o.jenis === "majuMasa" || o.sesi === 0)).toBe(true);
  });
});
