import { describe, expect, it } from "vitest";
import { bentukOrang, hariNota } from "./kehadiran";

const T = Date.UTC(2030, 0, 1, 0, 30);

describe("bentukOrang", () => {
  it("an unmarked person has no time and no flag", () => {
    expect(
      bentukOrang(
        { id: "a", nama: "Aina", status: "tidakHadir", pada: null, manual: false, ditandaOlehNama: null },
        "ms",
        "UTC",
      ),
    ).toEqual({ id: "a", nama: "Aina", status: "tidakHadir", masa: null, manual: false, penandaNama: null });
  });

  it("the time is read in the organisation's zone, not the device's", () => {
    const r = { id: "a", nama: "Aina", status: "hadir" as const, pada: T, manual: false, ditandaOlehNama: null };
    expect(bentukOrang(r, "en", "UTC").masa).toMatch(/12:30/);
    expect(bentukOrang(r, "en", "Asia/Kuala_Lumpur").masa).toMatch(/8:30/);
  });

  it("a manual row names its marker; a self check-in names nobody", () => {
    const manual = bentukOrang(
      { id: "a", nama: "Aina", status: "lewat", pada: T, manual: true, ditandaOlehNama: "Cikgu Budi" },
      "ms",
      "UTC",
    );
    expect(manual).toMatchObject({ status: "lewat", manual: true, penandaNama: "Cikgu Budi" });
    const sendiri = bentukOrang(
      { id: "b", nama: "Bala", status: "hadir", pada: T, manual: false, ditandaOlehNama: null },
      "ms",
      "UTC",
    );
    expect(sendiri).toMatchObject({ manual: false, penandaNama: null });
  });
});

describe("hariNota", () => {
  it("is the setting's days only for a viewer who may mark, on a closed sesi", () => {
    expect(hariNota("ditutup", true, 3)).toBe(3);
    expect(hariNota("ditutup", true, 0)).toBe(0);
    expect(hariNota("ditutup", false, 3)).toBeNull();
    expect(hariNota("dibuka", true, 3)).toBeNull();
    expect(hariNota("belumMula", true, 3)).toBeNull();
  });
});
