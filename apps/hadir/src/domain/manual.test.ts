import { describe, expect, it } from "vitest";
import { dalamTempohManual, type InputManual, tamatBerkesan } from "./manual";

const MINIT = 60_000;
const HARI = 86_400_000;
const MULA = Date.UTC(2030, 5, 1, 8, 0, 0);
const PANJANG = 45;
const RANCANGAN = MULA + PANJANG * MINIT;

const buka: InputManual = { status: "dibuka", mula: MULA, panjangMinit: PANJANG, tamat: null };
const tutup = (tamat: number): InputManual => ({ ...buka, status: "ditutup", tamat });

describe("tamatBerkesan", () => {
  it("is the stored tamat for a closed sesi, whatever the clock", () => {
    const tamat = MULA + 10 * MINIT;
    expect(tamatBerkesan(tutup(tamat), MULA)).toBe(tamat);
    expect(tamatBerkesan(tutup(tamat), RANCANGAN + 5 * HARI)).toBe(tamat);
  });

  it("is null while an open sesi is inside its length, including the last millisecond", () => {
    expect(tamatBerkesan(buka, MULA)).toBeNull();
    expect(tamatBerkesan(buka, RANCANGAN - 1)).toBeNull();
    expect(tamatBerkesan(buka, MULA - 1)).toBeNull();
  });

  it("is the planned end for an open sesi at or past its length (lazily expired)", () => {
    expect(tamatBerkesan(buka, RANCANGAN)).toBe(RANCANGAN);
    expect(tamatBerkesan(buka, RANCANGAN + 3 * HARI)).toBe(RANCANGAN);
  });
});

describe("dalamTempohManual", () => {
  it("is `dalam` for an open sesi from mula to the last millisecond", () => {
    expect(dalamTempohManual(buka, 0, MULA)).toBe("dalam");
    expect(dalamTempohManual(buka, 0, RANCANGAN - 1)).toBe("dalam");
  });

  it("is `belumMula` for an open sesi before mula, and only then", () => {
    expect(dalamTempohManual(buka, 3, MULA - 1)).toBe("belumMula");
    expect(dalamTempohManual(buka, 3, MULA)).toBe("dalam");
  });

  it("accepts up to and including tamat + days, and refuses one millisecond later", () => {
    const tamat = MULA + 20 * MINIT;
    for (const hari of [1, 2, 30]) {
      const akhir = tamat + hari * HARI;
      expect(dalamTempohManual(tutup(tamat), hari, akhir - 1)).toBe("dalam");
      expect(dalamTempohManual(tutup(tamat), hari, akhir)).toBe("dalam");
      expect(dalamTempohManual(tutup(tamat), hari, akhir + 1)).toBe("sudahLepas");
    }
  });

  it("with 0 days allows the closing instant itself and not the next millisecond", () => {
    const tamat = MULA + 20 * MINIT;
    expect(dalamTempohManual(tutup(tamat), 0, tamat)).toBe("dalam");
    expect(dalamTempohManual(tutup(tamat), 0, tamat + 1)).toBe("sudahLepas");
  });

  it("measures a lazily expired sesi from its planned end, not from the sweep", () => {
    expect(dalamTempohManual(buka, 0, RANCANGAN)).toBe("dalam");
    expect(dalamTempohManual(buka, 0, RANCANGAN + 1)).toBe("sudahLepas");
    expect(dalamTempohManual(buka, 1, RANCANGAN + HARI)).toBe("dalam");
    expect(dalamTempohManual(buka, 1, RANCANGAN + HARI + 1)).toBe("sudahLepas");
  });

  it("is `dalam` for a sesi closed before mula (clock set back), where tamat = mula", () => {
    expect(dalamTempohManual(tutup(MULA), 0, MULA - 5 * MINIT)).toBe("dalam");
  });

  it("does not depend on a zone: the window is a whole number of 24-hour days", () => {
    // 2030-03-10 07:00 UTC is a New York clock change; the rule stays 86 400 000 ms per day.
    const tamat = Date.UTC(2030, 2, 10, 7, 0, 0);
    expect(dalamTempohManual(tutup(tamat), 1, tamat + HARI)).toBe("dalam");
    expect(dalamTempohManual(tutup(tamat), 1, tamat + HARI + 1)).toBe("sudahLepas");
  });
});
