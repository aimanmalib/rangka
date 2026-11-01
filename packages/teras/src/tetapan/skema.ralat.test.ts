import { describe, expect, it } from "vitest";
import { mesejRalat, tetapanSah } from "../ujian/fixture";
import { skemaTetapan } from "./skema";

// ---------------------------------------------------------------------------
// Tests — validation rejections (all must return the right ralat.tetapan.* key)
// ---------------------------------------------------------------------------

describe("skemaTetapan — ralat nama", () => {
  it("menolak nama kosong", () => {
    expect(mesejRalat({ ...tetapanSah, nama: "" })).toContain("ralat.tetapan.nama");
  });

  it("menolak nama melebihi 80 aksara", () => {
    expect(mesejRalat({ ...tetapanSah, nama: "a".repeat(81) })).toContain("ralat.tetapan.nama");
  });
});

describe("skemaTetapan — ralat warna", () => {
  it("menolak hex pendek #RGB", () => {
    expect(mesejRalat({ ...tetapanSah, warna: "#1F3" })).toContain("ralat.tetapan.warna");
  });

  it("menolak hex tanpa #", () => {
    expect(mesejRalat({ ...tetapanSah, warna: "1F3A33" })).toContain("ralat.tetapan.warna");
  });

  it("menolak hex 8 digit", () => {
    expect(mesejRalat({ ...tetapanSah, warna: "#1F3A3300" })).toContain("ralat.tetapan.warna");
  });

  it("menolak string bukan hex", () => {
    expect(mesejRalat({ ...tetapanSah, warna: "#ZZZZZZ" })).toContain("ralat.tetapan.warna");
  });
});

describe("skemaTetapan — ralat zonMasa", () => {
  it("menolak zon masa tidak sah", () => {
    expect(mesejRalat({ ...tetapanSah, zonMasa: "Benua/BukanZon" })).toContain("ralat.tetapan.zonMasa");
  });

  it("menolak string rawak", () => {
    expect(mesejRalat({ ...tetapanSah, zonMasa: "bukan-zon" })).toContain("ralat.tetapan.zonMasa");
  });
});

describe("skemaTetapan — ralat waktuOperasi", () => {
  it("menolak format masa tanpa :", () => {
    expect(
      mesejRalat({
        ...tetapanSah,
        waktuOperasi: { ...tetapanSah.waktuOperasi, isn: { buka: "0800", tutup: "1700" } },
      }),
    ).toContain("ralat.tetapan.waktu");
  });

  it("menolak minit tidak sah :60", () => {
    expect(
      mesejRalat({
        ...tetapanSah,
        waktuOperasi: {
          ...tetapanSah.waktuOperasi,
          isn: { buka: "08:60", tutup: "17:00" },
        },
      }),
    ).toContain("ralat.tetapan.waktu");
  });

  it("menolak buka > tutup", () => {
    expect(
      mesejRalat({
        ...tetapanSah,
        waktuOperasi: {
          ...tetapanSah.waktuOperasi,
          isn: { buka: "17:00", tutup: "08:00" },
        },
      }),
    ).toContain("ralat.tetapan.waktu");
  });

  it("menolak buka == tutup", () => {
    expect(
      mesejRalat({
        ...tetapanSah,
        waktuOperasi: {
          ...tetapanSah.waktuOperasi,
          sel: { buka: "09:00", tutup: "09:00" },
        },
      }),
    ).toContain("ralat.tetapan.waktu");
  });
});

describe("skemaTetapan — ralat logo", () => {
  it("menolak logo http (bukan https)", () => {
    expect(mesejRalat({ ...tetapanSah, logo: "http://example.com/logo.png" })).toContain("ralat.tetapan.logo");
  });

  it("menolak logo bukan URL dan bukan path", () => {
    expect(mesejRalat({ ...tetapanSah, logo: "logo.png" })).toContain("ralat.tetapan.logo");
  });
});

describe("skemaTetapan — ralat tajuk", () => {
  it("menolak tajuk ms kosong", () => {
    expect(mesejRalat({ ...tetapanSah, tajuk: { ...tetapanSah.tajuk, ms: "" } })).toContain("ralat.tetapan.tajuk");
  });

  it("menolak tajuk en melebihi 120 aksara", () => {
    expect(mesejRalat({ ...tetapanSah, tajuk: { ...tetapanSah.tajuk, en: "a".repeat(121) } })).toContain(
      "ralat.tetapan.tajuk",
    );
  });
});

describe("skemaTetapan — ralat subtajuk", () => {
  it("menolak subtajuk ms melebihi 200 aksara", () => {
    expect(mesejRalat({ ...tetapanSah, subtajuk: { ms: "a".repeat(201), en: "" } })).toContain(
      "ralat.tetapan.subtajuk",
    );
  });

  it("semua ralat menggunakan kunci bermula ralat.tetapan.", () => {
    // Multiple fields invalid at once
    const ralat = mesejRalat({ ...tetapanSah, nama: "", warna: "MERAH" });
    expect(ralat.every((k) => k.startsWith("ralat.tetapan."))).toBe(true);
  });
});

describe("skemaTetapan — lalai diparse tanpa lontaran", () => {
  it("skemaTetapan.parse tidak lontarkan untuk input sah", () => {
    expect(() => skemaTetapan.parse(tetapanSah)).not.toThrow();
  });
});
