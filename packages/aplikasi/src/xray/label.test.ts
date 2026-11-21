import { describe, expect, it } from "vitest";
import { formatKredit, labelPendek, type PerkataanLabel, ringkasSpec, teksLabel, varianLabel } from "./label";

const kata: PerkataanLabel = { rangka: "RK", nama: "NM", sesi: "SS", kredit: "KR" };
const asal = {
  fail: ["x.tsx"],
  pertama: { id: "P9-9", kredit: 9.1, log: "docs/kiro/sesi/p.md" },
  sesi: [],
  spec: "rangka-teras R7",
};

describe("ringkasSpec", () => {
  it("drops the rangka-teras prefix only", () => {
    expect(ringkasSpec("rangka-teras R7")).toBe("R7");
    expect(ringkasSpec("tempah R13")).toBe("tempah R13");
    expect(ringkasSpec("demo R3")).toBe("demo R3");
  });
});

describe("formatKredit", () => {
  it("always has 2 decimals", () => {
    expect(formatKredit(9, "en")).toBe("9.00");
    expect(formatKredit(9.126, "en")).toBe("9.13");
    expect(formatKredit(10.8, "ms")).toMatch(/^10[.,]80$/);
  });
});

describe("teksLabel", () => {
  it("joins skeleton, name, spec, session and credits with the middle dot", () => {
    expect(teksLabel(asal, kata, "en")).toBe(`RK · NM · R7 · SS P9-9 · ${formatKredit(9.1, "en")} KR`);
  });

  it("omits the credits part when the credits are null (never estimated)", () => {
    const tanpa = { ...asal, pertama: { ...asal.pertama, kredit: null } };
    const teks = teksLabel(tanpa, kata, "en");
    expect(teks).toBe("RK · NM · R7 · SS P9-9");
    expect(teks).not.toContain("KR");
  });

  it("falls back to skeleton and name when there is no origin data", () => {
    expect(teksLabel(undefined, kata, "ms")).toBe("RK · NM");
  });

  it("is lowercase apart from ids the data gives", () => {
    const teks = teksLabel(asal, { rangka: "rangka", nama: "navigasi", sesi: "sesi", kredit: "kredit" }, "ms");
    expect(teks.replace("R7", "").replace("P9-9", "")).toBe(teks.replace("R7", "").replace("P9-9", "").toLowerCase());
  });
});

describe("varianLabel", () => {
  it("drops the credits first, then the spec ref, and never the session id", () => {
    expect(varianLabel(asal, kata, "en")).toEqual([
      `RK · NM · R7 · SS P9-9 · ${formatKredit(9.1, "en")} KR`,
      "RK · NM · R7 · SS P9-9",
      "RK · NM · SS P9-9",
    ]);
  });

  it("has no credits step when the credits are null", () => {
    const tanpa = { ...asal, pertama: { ...asal.pertama, kredit: null } };
    expect(varianLabel(tanpa, kata, "en")).toEqual(["RK · NM · R7 · SS P9-9", "RK · NM · SS P9-9"]);
  });

  it("is only skeleton and name without origin data, and the first version is teksLabel", () => {
    expect(varianLabel(undefined, kata, "en")).toEqual(["RK · NM"]);
    expect(varianLabel(asal, kata, "en")[0]).toBe(teksLabel(asal, kata, "en"));
  });
});

describe("labelPendek", () => {
  it("is skeleton and name", () => {
    expect(labelPendek(kata)).toBe("RK · NM");
  });
});
