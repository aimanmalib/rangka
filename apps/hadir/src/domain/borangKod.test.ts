// The check-in form rules (R7, R8, R14): result mapping, digit filter, lockout countdown, time format. No default of
// `konfig.json` is asserted: lengths and seconds are chosen here.

import { describe, expect, it } from "vitest";
import {
  adaSelesai,
  bakiKunci,
  formatPada,
  type KeadaanDaftar,
  mesejKeadaan,
  petakanHasil,
  tapisDigit,
} from "./borangKod";

const format = (ms: number) => `t${ms}`;

describe("petakanHasil", () => {
  it("a new check-in is berjaya with its status, and the formatted time", () => {
    expect(petakanHasil({ ok: true, sudahHadir: false, pada: 7, status: "hadir" }, format)).toEqual({
      jenis: "berjaya",
      pada: "t7",
      status: "hadir",
    });
    expect(petakanHasil({ ok: true, sudahHadir: false, pada: 7, status: "lewat" }, format)).toEqual({
      jenis: "berjaya",
      pada: "t7",
      status: "lewat",
    });
  });

  it("an earlier check-in carries the ORIGINAL time", () => {
    expect(petakanHasil({ ok: true, sudahHadir: true, pada: 3 }, format)).toEqual({ jenis: "sudahHadir", pada: "t3" });
  });

  it("each refusal key has its own state", () => {
    const kunci = (ralat: string, param?: Record<string, number>) =>
      petakanHasil(param === undefined ? { ok: false, ralat } : { ok: false, ralat, param }, format).jenis;
    expect(kunci("ralat.hadir.kodSalah")).toBe("kodSalah");
    expect(kunci("ralat.hadir.terkunci", { saat: 12 })).toBe("terkunci");
    expect(kunci("ralat.hadir.sesiDitutup")).toBe("ditutup");
    expect(kunci("ralat.hadir.belumMula")).toBe("belumMula");
    expect(kunci("ralat.hadir.sibuk")).toBe("sibuk");
    expect(kunci("ralat.hadir.tidakDijumpai")).toBe("tidakTersedia");
  });

  it("the lockout keeps its seconds, rounded up to at least 1", () => {
    expect(petakanHasil({ ok: false, ralat: "ralat.hadir.terkunci", param: { saat: 41 } }, format)).toEqual({
      jenis: "terkunci",
      saat: 41,
    });
    expect(petakanHasil({ ok: false, ralat: "ralat.hadir.terkunci", param: { saat: 0.2 } }, format)).toEqual({
      jenis: "terkunci",
      saat: 1,
    });
  });

  it("a lockout without usable seconds, and any unknown key, become a general failure", () => {
    expect(petakanHasil({ ok: false, ralat: "ralat.hadir.terkunci" }, format).jenis).toBe("gagalUmum");
    expect(petakanHasil({ ok: false, ralat: "ralat.hadir.terkunci", param: { saat: "x" } }, format).jenis).toBe(
      "gagalUmum",
    );
    expect(petakanHasil({ ok: false, ralat: "ralat.entah" }, format).jenis).toBe("gagalUmum");
  });
});

describe("adaSelesai", () => {
  it("removes the form after a result that cannot change, and keeps it for a retry", () => {
    const selesai: KeadaanDaftar[] = [
      { jenis: "berjaya", pada: "x", status: "hadir" },
      { jenis: "sudahHadir", pada: "x" },
      { jenis: "ditutup" },
      { jenis: "tidakTersedia" },
    ];
    const ulang: KeadaanDaftar[] = [
      { jenis: "kodSalah" },
      { jenis: "terkunci", saat: 5 },
      { jenis: "belumMula" },
      { jenis: "sibuk" },
      { jenis: "gagalUmum" },
    ];
    for (const k of selesai) expect(adaSelesai(k), k.jenis).toBe(true);
    for (const k of ulang) expect(adaSelesai(k), k.jenis).toBe(false);
  });
});

describe("tapisDigit", () => {
  it("keeps ASCII digits only, cut to the length", () => {
    expect(tapisDigit("12 34-5a6", 6)).toBe("123456");
    expect(tapisDigit("123456789", 4)).toBe("1234");
    expect(tapisDigit("abc", 4)).toBe("");
    expect(tapisDigit("٣٤٥", 4)).toBe(""); // Arabic-Indic digits are not accepted
    expect(tapisDigit("0012", 4)).toBe("0012"); // leading zeros stay
    expect(tapisDigit("123", 0)).toBe("");
  });
});

describe("bakiKunci", () => {
  it("counts down from the seconds of the answer and never goes below 0", () => {
    expect(bakiKunci(60, 0)).toBe(60);
    expect(bakiKunci(60, 1)).toBe(60); // 59.999 s left still reads 60
    expect(bakiKunci(60, 1000)).toBe(59);
    expect(bakiKunci(60, 59_001)).toBe(1);
    expect(bakiKunci(60, 60_000)).toBe(0);
    expect(bakiKunci(60, 999_999)).toBe(0);
  });

  it("an elapsed time below 0 (a timer quirk) does not add seconds", () => {
    expect(bakiKunci(10, -5000)).toBe(10);
  });
});

describe("formatPada", () => {
  it("shows the organisation's zone, not the device zone", () => {
    const ms = Date.UTC(2030, 0, 1, 23, 30, 5);
    const a = formatPada(ms, "en", "UTC");
    const b = formatPada(ms, "en", "Pacific/Auckland");
    expect(a).toContain("11:30:05");
    expect(b).not.toBe(a);
    expect(formatPada(ms, "ms", "UTC")).not.toBe("");
  });
});

describe("mesejKeadaan", () => {
  it("names a message for every state, with the params its text needs", () => {
    expect(mesejKeadaan({ jenis: "sudahHadir", pada: "09:00" }, 0)).toEqual({
      kunci: "status.hadir.sudahHadir",
      param: { pada: "09:00" },
    });
    expect(mesejKeadaan({ jenis: "terkunci", saat: 30 }, 12)).toEqual({
      kunci: "ralat.hadir.terkunci",
      param: { saat: 12 },
    });
    const semua: KeadaanDaftar[] = [
      { jenis: "berjaya", pada: "x", status: "lewat" },
      { jenis: "kodSalah" },
      { jenis: "ditutup" },
      { jenis: "belumMula" },
      { jenis: "sibuk" },
      { jenis: "tidakTersedia" },
      { jenis: "gagalUmum" },
    ];
    expect(new Set(semua.map((k) => mesejKeadaan(k, 0).kunci)).size).toBe(semua.length);
  });

  it("no state type has a field that could hold the typed kod", () => {
    const contoh: KeadaanDaftar[] = [
      petakanHasil({ ok: true, sudahHadir: false, pada: 1, status: "hadir" }, format),
      petakanHasil({ ok: false, ralat: "ralat.hadir.kodSalah" }, format),
    ];
    for (const k of contoh)
      expect(Object.keys(k).every((x) => ["jenis", "pada", "status", "saat"].includes(x))).toBe(true);
  });
});
