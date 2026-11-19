import { describe, expect, it } from "vitest";
import { bacaBorangSesi, kunciGagalUmum, medanPertama, petakanRalatBuka, semakBorangSesi } from "./borangSesi";

describe("petakanRalatBuka", () => {
  it.each([
    ["ralat.hadir.sesi.tajuk", "tajuk"],
    ["ralat.hadir.sesi.jenis", "jenis"],
    ["ralat.hadir.sesi.panjang", "panjang"],
    ["ralat.hadir.sesi.jangkaan", "jangkaan"],
  ] as const)("%s belongs to the field %s and keeps its params", (kunci, medan) => {
    expect(petakanRalatBuka({ ralat: kunci, param: { had: 7 } })).toEqual({ medan, kunci, param: { had: 7 } });
    expect(petakanRalatBuka({ ralat: kunci })).toEqual({ medan, kunci });
  });

  it("keeps the busy and refusal keys at form level and turns anything else into the general failure", () => {
    expect(petakanRalatBuka({ ralat: "ralat.hadir.sibuk" })).toEqual({ medan: "umum", kunci: "ralat.hadir.sibuk" });
    expect(petakanRalatBuka({ ralat: "ralat.tiadaAkses" })).toEqual({ medan: "umum", kunci: "ralat.tiadaAkses" });
    expect(petakanRalatBuka({ ralat: "ralat.hadir.tidakDijumpai", param: { a: 1 } })).toEqual({
      medan: "umum",
      kunci: kunciGagalUmum,
    });
  });
});

describe("medanPertama", () => {
  it("is the first invalid field in page order, whatever the order of the errors", () => {
    const r = (medan: "tajuk" | "jenis" | "panjang" | "jangkaan" | "umum") => ({ medan, kunci: "k" });
    expect(medanPertama([r("jangkaan"), r("panjang")])).toBe("panjang");
    expect(medanPertama([r("umum"), r("tajuk")])).toBe("tajuk");
    expect(medanPertama([r("umum")])).toBe("umum");
    expect(medanPertama([])).toBeNull();
  });
});

describe("semakBorangSesi", () => {
  const had = { panjangTajukMaks: 40, panjangSesi: { min: 3, maks: 200 } };
  const baik = { tajuk: "Kelas", jenis: "k", panjangMinit: 50 };

  it("returns every field error at once, in page order, with the service's keys and params", () => {
    const r = semakBorangSesi({ tajuk: "  ", jenis: "k", panjangMinit: had.panjangSesi.maks + 1 }, had);
    expect(r).toEqual([
      { medan: "tajuk", kunci: "ralat.hadir.sesi.tajuk", param: { had: had.panjangTajukMaks } },
      { medan: "panjang", kunci: "ralat.hadir.sesi.panjang", param: { min: 3, maks: had.panjangSesi.maks } },
    ]);
    expect(medanPertama(r)).toBe("tajuk");
  });

  it("accepts valid input, including both bounds", () => {
    expect(semakBorangSesi(baik, had)).toEqual([]);
    expect(semakBorangSesi({ ...baik, panjangMinit: had.panjangSesi.min }, had)).toEqual([]);
    expect(semakBorangSesi({ ...baik, panjangMinit: had.panjangSesi.maks }, had)).toEqual([]);
  });

  it("refuses a length that is not a whole number (NaN from a non-digit text)", () => {
    const { panjangMinit } = bacaBorangSesi({ panjang: "abc" });
    expect(semakBorangSesi({ ...baik, panjangMinit }, had).map((e) => e.medan)).toEqual(["panjang"]);
  });

  it("uses at least 1 as the minimum, and refuses a title over the limit and an empty type", () => {
    const r = semakBorangSesi(
      { tajuk: "x".repeat(had.panjangTajukMaks + 1), jenis: "", panjangMinit: 0 },
      { ...had, panjangSesi: { min: 0, maks: 9 } },
    );
    expect(r.map((e) => e.medan)).toEqual(["tajuk", "jenis", "panjang"]);
    expect(r[2]?.param).toEqual({ min: 1, maks: 9 });
  });
});

describe("bacaBorangSesi", () => {
  it("reads a role-based body", () => {
    expect(
      bacaBorangSesi({
        tajuk: "Kelas",
        jenis: "k",
        panjang: " 45 ",
        mod: "peranan",
        peranan: ["staf"],
        pengguna: ["x"],
      }),
    ).toEqual({ tajuk: "Kelas", jenis: "k", panjangMinit: 45, jangkaan: { mod: "peranan", peranan: ["staf"] } });
  });

  it("reads a chosen-members body and ignores the role list", () => {
    const b = bacaBorangSesi({
      tajuk: "",
      jenis: "",
      panjang: "5",
      mod: "pilihan",
      pengguna: ["u1", 3, "u2"],
      peranan: ["staf"],
    });
    expect(b.jangkaan).toEqual({ mod: "pilihan", pengguna: ["u1", "u2"] });
  });

  it("leaves the roles open (the service then uses the setting) when none were sent", () => {
    expect(bacaBorangSesi({ mod: "peranan" }).jangkaan).toEqual({ mod: "peranan", peranan: undefined });
  });

  it.each(["", "abc", "1e2", "-5", "4.5", "0x10", "9999999"])(
    "turns the length %j into NaN so the service refuses it",
    (panjang) => {
      expect(Number.isNaN(bacaBorangSesi({ panjang }).panjangMinit)).toBe(true);
    },
  );

  it.each([null, undefined, 5, "x", [], { tajuk: 3, jenis: {}, panjang: 9 }])("never throws on %j", (mentah) => {
    const b = bacaBorangSesi(mentah);
    expect(b.tajuk).toBe("");
    expect(b.jenis).toBe("");
    expect(Number.isNaN(b.panjangMinit)).toBe(true);
  });
});
