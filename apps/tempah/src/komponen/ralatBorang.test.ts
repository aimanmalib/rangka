// Helpers of the settings forms (R12): grouping of field errors and the `{label}` value of the in-use message.

import { describe, expect, it } from "vitest";
import { paramRalat, petaRalat, ralatMedan } from "./ralatBorang";

describe("petaRalat and ralatMedan", () => {
  const ralat = [
    { medan: "hariKeHadapan", kunci: "k1" },
    { medan: "jenisSumber", kunci: "k2" },
    { medan: "jenisSumber.0.label.ms", kunci: "k3" },
    { medan: "jenisSumber", kunci: "k4" },
  ];

  it("groups by exact field path, in order", () => {
    const peta = petaRalat(ralat);
    expect(ralatMedan(peta, "jenisSumber").map((r) => r.kunci)).toEqual(["k2", "k4"]);
    expect(ralatMedan(peta, "jenisSumber.0.label.ms").map((r) => r.kunci)).toEqual(["k3"]);
  });

  it("a field path does not pick up the errors of the fields under it, or of a longer index", () => {
    const peta = petaRalat([...ralat, { medan: "jenisSumber.10.label.ms", kunci: "k5" }]);
    expect(ralatMedan(peta, "jenisSumber.1.label.ms")).toEqual([]);
    expect(ralatMedan(peta, "tiada")).toEqual([]);
  });
});

describe("paramRalat", () => {
  const nilai = { kunci: "jenis-a", labelMs: "Jenis A", labelEn: "Type A" };

  it("fills {label} in the language of the screen", () => {
    expect(paramRalat("ms", nilai).label).toBe("Jenis A");
    expect(paramRalat("en", nilai).label).toBe("Type A");
  });

  it("passes other values through and adds no label when the service gave none", () => {
    expect(paramRalat("en", { had: 3 })).toEqual({ had: 3 });
    expect(paramRalat("ms")).toEqual({});
  });
});
