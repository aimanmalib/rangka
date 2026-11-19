import { describe, expect, it } from "vitest";
import { bacaDenyutKlien, bahagianBaki, type DenyutKlien, keadaanPapan, perluPoll, sudahTutup } from "./papanKod";

const kiraan = { x: 3, y: 10, tambahan: 1 };
const KOD = "048213";
const dibuka: DenyutKlien = { keadaan: "dibuka", tetingkap: 4, bakiMs: 9000, saatDenyut: 2, kod: KOD, kiraan };
const tutup = (sebab: "manual" | "tamat" | "belumMula"): DenyutKlien => ({ keadaan: "ditutup", sebab, kiraan });

describe("bacaDenyutKlien", () => {
  it("accepts the payload of an open sesi and of a closed one", () => {
    expect(bacaDenyutKlien(JSON.parse(JSON.stringify(dibuka)))).toEqual(dibuka);
    expect(bacaDenyutKlien({ keadaan: "ditutup", sebab: "tamat", kiraan })).toEqual(tutup("tamat"));
  });

  it("keeps leading zeros of the kod", () => {
    expect(bacaDenyutKlien(dibuka)).toMatchObject({ kod: KOD });
  });

  it.each([
    ["null", null],
    ["a string", "{}"],
    ["no state", { kiraan }],
    ["an unknown state", { ...dibuka, keadaan: "lain" }],
    ["no count", { ...dibuka, kiraan: undefined }],
    ["a negative count", { ...dibuka, kiraan: { ...kiraan, x: -1 } }],
    ["a fractional count", { ...dibuka, kiraan: { ...kiraan, y: 1.5 } }],
    ["a kod with letters", { ...dibuka, kod: "12a456" }],
    ["an empty kod", { ...dibuka, kod: "" }],
    ["a kod as a number", { ...dibuka, kod: 48213 }],
    ["no time left", { ...dibuka, bakiMs: 0 }],
    ["an infinite time left", { ...dibuka, bakiMs: Number.POSITIVE_INFINITY }],
    ["a bad interval", { ...dibuka, saatDenyut: 0 }],
    ["an unknown close reason", { keadaan: "ditutup", sebab: "lain", kiraan }],
    ["an open payload without a kod", { ...dibuka, kod: undefined }],
  ])("rejects %s", (_nama, nilai) => {
    expect(bacaDenyutKlien(nilai)).toBeNull();
  });
});

describe("keadaanPapan", () => {
  it("before any answer: loading, or not current after a failure", () => {
    expect(keadaanPapan({ denyut: null, gagal: false, berlaluMs: 0 })).toEqual({ jenis: "memuat", kiraan: null });
    expect(keadaanPapan({ denyut: null, gagal: true, berlaluMs: 0 })).toEqual({ jenis: "tidakTerkini", kiraan: null });
  });

  it("open with time left: the kod, the time left and the count", () => {
    expect(keadaanPapan({ denyut: dibuka, gagal: false, berlaluMs: 1000 })).toEqual({
      jenis: "semasa",
      kod: KOD,
      bakiMs: 8000,
      saat: 8,
      kiraan,
    });
  });

  it("countdown at 0: waiting for a new kod, no kod, the count kept", () => {
    for (const berlalu of [9000, 12_345]) {
      const p = keadaanPapan({ denyut: dibuka, gagal: false, berlaluMs: berlalu });
      expect(p).toEqual({ jenis: "menunggu", kiraan });
      expect(p.kod).toBeUndefined();
    }
  });

  it("a failed poll hides the kod even with time left, and keeps the count", () => {
    const p = keadaanPapan({ denyut: dibuka, gagal: true, berlaluMs: 10 });
    expect(p).toEqual({ jenis: "tidakTerkini", kiraan });
    expect(Object.keys(p)).not.toContain("kod");
  });

  it("closed stays closed, with the final count and no kod, whatever else is set", () => {
    for (const sebab of ["manual", "tamat"] as const) {
      for (const gagal of [false, true]) {
        const p = keadaanPapan({ denyut: tutup(sebab), gagal, berlaluMs: 5 });
        expect(p).toEqual({ jenis: "ditutup", kiraan });
      }
    }
  });

  it("not started: its own state, not current after a failure", () => {
    expect(keadaanPapan({ denyut: tutup("belumMula"), gagal: false, berlaluMs: 0 }).jenis).toBe("belumMula");
    expect(keadaanPapan({ denyut: tutup("belumMula"), gagal: true, berlaluMs: 0 }).jenis).toBe("tidakTerkini");
  });

  it("never returns a kod outside the semasa state", () => {
    for (const denyut of [null, dibuka, tutup("manual"), tutup("belumMula")]) {
      for (const gagal of [false, true]) {
        for (const berlaluMs of [0, 4000, 9000, 20_000]) {
          const p = keadaanPapan({ denyut, gagal, berlaluMs });
          if (p.jenis !== "semasa") expect(p.kod).toBeUndefined();
        }
      }
    }
  });
});

describe("perluPoll", () => {
  const asas = { denyut: dibuka, gagal: false, sedangPoll: false, berlaluMs: 100, sejakPollMs: 100, selangMs: 2000 };

  it("waits while the interval and the countdown allow", () => {
    expect(perluPoll(asas)).toBe(false);
  });

  it("polls when the interval has passed, exactly at it", () => {
    expect(perluPoll({ ...asas, sejakPollMs: 1999 })).toBe(false);
    expect(perluPoll({ ...asas, sejakPollMs: 2000 })).toBe(true);
  });

  it("polls at once when the countdown reaches 0, before the interval", () => {
    expect(perluPoll({ ...asas, berlaluMs: 8999 })).toBe(false);
    expect(perluPoll({ ...asas, berlaluMs: 9000 })).toBe(true);
  });

  it("never while a request is in flight", () => {
    expect(perluPoll({ ...asas, sedangPoll: true, sejakPollMs: 99_999, berlaluMs: 99_999 })).toBe(false);
  });

  it("stops for good when the sesi is closed, but not when it has not started", () => {
    expect(perluPoll({ ...asas, denyut: tutup("manual"), sejakPollMs: 99_999 })).toBe(false);
    expect(perluPoll({ ...asas, denyut: tutup("tamat"), sejakPollMs: 99_999 })).toBe(false);
    expect(perluPoll({ ...asas, denyut: tutup("belumMula"), sejakPollMs: 2000 })).toBe(true);
  });

  it("after a failure it retries on the interval, not on every tick", () => {
    expect(perluPoll({ ...asas, gagal: true, berlaluMs: 99_999 })).toBe(false);
    expect(perluPoll({ ...asas, gagal: true, sejakPollMs: 2000 })).toBe(true);
    expect(perluPoll({ ...asas, denyut: null, gagal: true, sejakPollMs: 2000 })).toBe(true);
  });
});

describe("sudahTutup and bahagianBaki", () => {
  it("only manual and tamat are final", () => {
    expect(sudahTutup(null)).toBe(false);
    expect(sudahTutup(dibuka)).toBe(false);
    expect(sudahTutup(tutup("belumMula"))).toBe(false);
    expect(sudahTutup(tutup("manual"))).toBe(true);
    expect(sudahTutup(tutup("tamat"))).toBe(true);
  });

  it("the bar share stays inside 0..1", () => {
    expect(bahagianBaki(15_000, 30_000)).toBe(0.5);
    expect(bahagianBaki(40_000, 30_000)).toBe(1);
    expect(bahagianBaki(-5, 30_000)).toBe(0);
    expect(bahagianBaki(1000, 0)).toBe(0);
    expect(bahagianBaki(Number.NaN, 30_000)).toBe(0);
  });
});
