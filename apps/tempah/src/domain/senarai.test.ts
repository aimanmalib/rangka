// View model helpers of the list screens.

import { tempatanKeUtc } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { bolehBatalBaris, kumpulMasa, pautanOrg, rentangTempatan } from "./senarai";

const ZON = "Asia/Kuala_Lumpur";
const TARIKH = "2030-01-07";
const pada = (j: number, m = 0) => tempatanKeUtc(TARIKH, j * 60 + m, ZON) ?? Number.NaN;

describe("rentangTempatan", () => {
  it("reads the time in the organisation's zone, not UTC", () => {
    const r = rentangTempatan("en", ZON, pada(10), pada(11, 30));
    expect(r).toMatchObject({ masaMula: "10:00", masaTamat: "11:30" });
    expect(r.tarikh).toContain("2030");
  });

  it("follows the locale for the date", () => {
    expect(rentangTempatan("ms", ZON, pada(10), pada(11)).tarikh).not.toBe(
      rentangTempatan("en", ZON, pada(10), pada(11)).tarikh,
    );
  });
});

describe("kumpulMasa", () => {
  const sekarang = new Date(pada(12));
  const baris = [
    { id: "c", mula: pada(15) },
    { id: "a", mula: pada(9) },
    { id: "b", mula: pada(13) },
    { id: "d", mula: pada(12) },
    { id: "e", mula: pada(8) },
  ];

  it("splits at now: soonest first for upcoming, latest first for past; a start equal to now has started", () => {
    const { akanDatang, lepas } = kumpulMasa(baris, sekarang);
    expect(akanDatang.map((b) => b.id)).toEqual(["b", "c"]);
    expect(lepas.map((b) => b.id)).toEqual(["d", "a", "e"]);
  });
});

describe("bolehBatalBaris", () => {
  const sekarang = new Date(pada(12));
  it("needs the role, a blocking status and a start in the future", () => {
    expect(bolehBatalBaris({ status: "menunggu", mula: pada(13) }, sekarang, true)).toBe(true);
    expect(bolehBatalBaris({ status: "diluluskan", mula: pada(13) }, sekarang, true)).toBe(true);
    expect(bolehBatalBaris({ status: "diluluskan", mula: pada(13) }, sekarang, false)).toBe(false);
    expect(bolehBatalBaris({ status: "ditolak", mula: pada(13) }, sekarang, true)).toBe(false);
    expect(bolehBatalBaris({ status: "dibatalkan", mula: pada(13) }, sekarang, true)).toBe(false);
    expect(bolehBatalBaris({ status: "menunggu", mula: pada(12) }, sekarang, true)).toBe(false);
  });
});

describe("pautanOrg", () => {
  it("builds organisation paths and encodes the slug", () => {
    expect(pautanOrg("sk-a")).toBe("/o/sk-a");
    expect(pautanOrg("sk-a", "saya")).toBe("/o/sk-a/saya");
    expect(pautanOrg("a/b", "kelulusan")).toBe("/o/a%2Fb/kelulusan");
  });
});
