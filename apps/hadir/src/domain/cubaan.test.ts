import { describe, expect, it } from "vitest";
import { keputusanCubaan, langkahCubaan } from "./cubaan";

const sekarang = 5_000_000;

describe("keputusanCubaan", () => {
  it("allows with the stored count when there is no lockout", () => {
    expect(keputusanCubaan({ bil: 0, kunciHingga: null }, sekarang)).toEqual({ jenis: "boleh", bil: 0 });
    expect(keputusanCubaan({ bil: 2, kunciHingga: null }, sekarang)).toEqual({ jenis: "boleh", bil: 2 });
  });

  it("is locked while kunciHingga is in the future, with the seconds rounded up", () => {
    expect(keputusanCubaan({ bil: 3, kunciHingga: sekarang + 30_000 }, sekarang)).toEqual({
      jenis: "terkunci",
      saat: 30,
    });
    expect(keputusanCubaan({ bil: 3, kunciHingga: sekarang + 30_001 }, sekarang)).toEqual({
      jenis: "terkunci",
      saat: 31,
    });
    expect(keputusanCubaan({ bil: 3, kunciHingga: sekarang + 29_999 }, sekarang)).toEqual({
      jenis: "terkunci",
      saat: 30,
    });
  });

  it("never says 0 seconds while still locked (1 ms left)", () => {
    expect(keputusanCubaan({ bil: 3, kunciHingga: sekarang + 1 }, sekarang)).toEqual({ jenis: "terkunci", saat: 1 });
  });

  it("is locked up to 1 ms before the end and open exactly at the end, with the count reset", () => {
    const kunciHingga = sekarang + 10_000;
    expect(keputusanCubaan({ bil: 3, kunciHingga }, kunciHingga - 1).jenis).toBe("terkunci");
    expect(keputusanCubaan({ bil: 3, kunciHingga }, kunciHingga)).toEqual({ jenis: "boleh", bil: 0 });
    expect(keputusanCubaan({ bil: 3, kunciHingga }, kunciHingga + 1)).toEqual({ jenis: "boleh", bil: 0 });
  });
});

describe("langkahCubaan", () => {
  it("only counts below the limit", () => {
    expect(langkahCubaan(0, 3, 60, sekarang)).toEqual({ bil: 1, kunciHingga: null, mulaKunci: false });
    expect(langkahCubaan(1, 3, 60, sekarang)).toEqual({ bil: 2, kunciHingga: null, mulaKunci: false });
  });

  it("starts the lockout on the attempt that reaches the limit", () => {
    expect(langkahCubaan(2, 3, 60, sekarang)).toEqual({ bil: 3, kunciHingga: sekarang + 60_000, mulaKunci: true });
  });

  it("with a limit of 1 the first wrong code starts the lockout", () => {
    expect(langkahCubaan(0, 1, 5, sekarang)).toEqual({ bil: 1, kunciHingga: sekarang + 5000, mulaKunci: true });
  });

  it("agrees with keputusanCubaan: the lockout it starts reports the full length, then ends on the millisecond", () => {
    const l = langkahCubaan(2, 3, 45, sekarang);
    expect(keputusanCubaan({ bil: l.bil, kunciHingga: l.kunciHingga }, sekarang)).toEqual({
      jenis: "terkunci",
      saat: 45,
    });
    expect(keputusanCubaan({ bil: l.bil, kunciHingga: l.kunciHingga }, sekarang + 45_000).jenis).toBe("boleh");
  });

  it("starts the lockout exactly once over a run of wrong codes", () => {
    let k = { bil: 0, kunciHingga: null as number | null };
    let mula = 0;
    for (let i = 0; i < 10; i++) {
      const d = keputusanCubaan(k, sekarang);
      if (d.jenis === "terkunci") continue;
      const l = langkahCubaan(d.bil, 4, 60, sekarang);
      if (l.mulaKunci) mula++;
      k = { bil: l.bil, kunciHingga: l.kunciHingga };
    }
    expect(mula).toBe(1);
  });
});
