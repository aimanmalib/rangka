import { describe, expect, it } from "vitest";
import { binaDenyut, paparanKod } from "./paparan";

const mula = 1_700_000_000_000;
const panjangMinit = 30;
const setelan = { saatPutaran: 9, saatDenyut: 2 };
const L = setelan.saatPutaran * 1000;
const dibuka = { status: "dibuka", mula, panjangMinit } as const;

describe("binaDenyut", () => {
  it("open: window, time left, polling interval and the flag that a kod belongs in it", () => {
    expect(binaDenyut(dibuka, setelan, mula + 2 * L + 1000)).toEqual({
      keadaan: "dibuka",
      tetingkap: 2,
      bakiMs: L - 1000,
      saatDenyut: setelan.saatDenyut,
      adaKod: true,
    });
  });

  it("at mula the window is 0 with a full window left", () => {
    expect(binaDenyut(dibuka, setelan, mula)).toMatchObject({ keadaan: "dibuka", tetingkap: 0, bakiMs: L });
  });

  it("on a window edge the new window starts with a full window left", () => {
    expect(binaDenyut(dibuka, setelan, mula + L - 1)).toMatchObject({ tetingkap: 0, bakiMs: 1 });
    expect(binaDenyut(dibuka, setelan, mula + L)).toMatchObject({ tetingkap: 1, bakiMs: L });
  });

  it("not started: the reason only, no kod field and no window", () => {
    const d = binaDenyut(dibuka, setelan, mula - 1);
    expect(d).toEqual({ keadaan: "ditutup", sebab: "belumMula" });
    expect(Object.keys(d)).not.toContain("kod");
    expect(Object.keys(d)).not.toContain("adaKod");
  });

  it("closed by length or by hand: the reason only", () => {
    const tamat = mula + panjangMinit * 60_000;
    expect(binaDenyut(dibuka, setelan, tamat)).toEqual({ keadaan: "ditutup", sebab: "tamat" });
    expect(binaDenyut({ ...dibuka, status: "ditutup" }, setelan, mula + 1)).toEqual({
      keadaan: "ditutup",
      sebab: "manual",
    });
  });

  it("the last open millisecond still carries a window", () => {
    const tamat = mula + panjangMinit * 60_000;
    expect(binaDenyut(dibuka, setelan, tamat - 1).keadaan).toBe("dibuka");
  });
});

describe("paparanKod", () => {
  it("shows the kod with the time left and the seconds rounded up", () => {
    expect(paparanKod(9000, 0, false)).toEqual({ jenis: "tunjuk", bakiMs: 9000, saat: 9 });
    expect(paparanKod(9000, 1, false)).toEqual({ jenis: "tunjuk", bakiMs: 8999, saat: 9 });
    expect(paparanKod(9000, 8999, false)).toEqual({ jenis: "tunjuk", bakiMs: 1, saat: 1 });
  });

  it("hides the kod at 0 ms left and after", () => {
    expect(paparanKod(9000, 9000, false)).toEqual({ jenis: "tidakTerkini", sebab: "habis" });
    expect(paparanKod(9000, 9001, false)).toEqual({ jenis: "tidakTerkini", sebab: "habis" });
  });

  it("hides the kod after a failed poll even with time left, and the failure is named first", () => {
    expect(paparanKod(9000, 10, true)).toEqual({ jenis: "tidakTerkini", sebab: "gagal" });
    expect(paparanKod(9000, 9000, true)).toEqual({ jenis: "tidakTerkini", sebab: "gagal" });
  });

  it("treats a non-finite value as not current", () => {
    expect(paparanKod(Number.NaN, 0, false).jenis).toBe("tidakTerkini");
    expect(paparanKod(9000, Number.NaN, false).jenis).toBe("tidakTerkini");
  });
});
