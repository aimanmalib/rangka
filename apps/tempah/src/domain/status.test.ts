import { describe, expect, it } from "vitest";
import { type StatusTempahan, semuaStatus } from "../db/skema";
import { bertindih, cariKonflik, menyekat, statusMenyekat } from "./bertindih";
import { peralihanSah, perluSemakBertindih } from "./status";

describe("bertindih", () => {
  it("overlaps when intervals intersect, not when they only touch", () => {
    expect(bertindih({ mula: 0, tamat: 10 }, { mula: 5, tamat: 15 })).toBe(true);
    expect(bertindih({ mula: 0, tamat: 10 }, { mula: 10, tamat: 20 })).toBe(false);
    expect(bertindih({ mula: 10, tamat: 20 }, { mula: 0, tamat: 10 })).toBe(false);
  });

  it("treats a contained interval as overlapping", () => {
    expect(bertindih({ mula: 0, tamat: 100 }, { mula: 40, tamat: 50 })).toBe(true);
  });
});

describe("menyekat and statusMenyekat", () => {
  it("blocks menunggu and diluluskan only", () => {
    expect([...statusMenyekat].sort()).toEqual(["diluluskan", "menunggu"]);
    expect(semuaStatus.filter(menyekat).sort()).toEqual(["diluluskan", "menunggu"]);
  });
});

describe("cariKonflik", () => {
  const sedia = [
    { mula: 0, tamat: 10, status: "ditolak" as const },
    { mula: 5, tamat: 15, status: "dibatalkan" as const },
    { mula: 20, tamat: 30, status: "menunggu" as const },
    { mula: 40, tamat: 50, status: "diluluskan" as const },
  ];

  it("ignores rejected and cancelled tempahan", () => {
    expect(cariKonflik({ mula: 0, tamat: 15 }, sedia)).toBeUndefined();
  });

  it("returns the blocking tempahan that overlaps", () => {
    expect(cariKonflik({ mula: 25, tamat: 45 }, sedia)).toBe(sedia[2]);
    expect(cariKonflik({ mula: 45, tamat: 60 }, sedia)).toBe(sedia[3]);
  });

  it("allows a range back to back with a blocking one", () => {
    expect(cariKonflik({ mula: 30, tamat: 40 }, sedia)).toBeUndefined();
  });
});

describe("peralihanSah", () => {
  const sah: [StatusTempahan, StatusTempahan][] = [
    ["menunggu", "diluluskan"],
    ["menunggu", "ditolak"],
    ["menunggu", "dibatalkan"],
    ["diluluskan", "dibatalkan"],
  ];

  it("allows exactly the four legal edges", () => {
    const semua = semuaStatus.flatMap((a) => semuaStatus.map((b) => [a, b] as const));
    const dibenarkan = semua.filter(([a, b]) => peralihanSah(a, b));
    expect(dibenarkan).toEqual(expect.arrayContaining(sah));
    expect(dibenarkan).toHaveLength(sah.length);
  });

  it("never leaves a final status", () => {
    for (const b of semuaStatus) {
      expect(peralihanSah("ditolak", b)).toBe(false);
      expect(peralihanSah("dibatalkan", b)).toBe(false);
    }
  });
});

describe("perluSemakBertindih", () => {
  it("is needed only when a non-blocking status becomes blocking", () => {
    expect(perluSemakBertindih("ditolak", "menunggu")).toBe(true);
    expect(perluSemakBertindih("dibatalkan", "diluluskan")).toBe(true);
    expect(perluSemakBertindih("menunggu", "diluluskan")).toBe(false);
    expect(perluSemakBertindih("menunggu", "ditolak")).toBe(false);
    expect(perluSemakBertindih("diluluskan", "dibatalkan")).toBe(false);
  });

  it("is false on every legal edge", () => {
    for (const a of semuaStatus) {
      for (const b of semuaStatus) {
        if (peralihanSah(a, b)) expect(perluSemakBertindih(a, b)).toBe(false);
      }
    }
  });
});
