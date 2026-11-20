import { describe, expect, it } from "vitest";
import { kumpulanAngka, sasaranPertama, sasaranRalat } from "./ralatTetapanSkrin";

const ralat = (...medan: string[]) => medan.map((m) => ({ medan: m, kunci: "ralat.x" }));

describe("sasaranRalat", () => {
  it("keeps the path of a number field, grace and the role group", () => {
    expect(sasaranRalat("panjangKod")).toBe("panjangKod");
    expect(sasaranRalat("grace")).toBe("grace");
    expect(sasaranRalat("peranJangkaan")).toBe("peranJangkaan");
  });

  it("shows every role path at the role group", () => {
    expect(sasaranRalat("peranJangkaan.0")).toBe("peranJangkaan");
    expect(sasaranRalat("peranJangkaan.12")).toBe("peranJangkaan");
  });

  it("keeps the label paths of a type row", () => {
    expect(sasaranRalat("jenisSesi.2.label.ms")).toBe("jenisSesi.2.label.ms");
    expect(sasaranRalat("jenisSesi.0.label.en")).toBe("jenisSesi.0.label.en");
  });

  it("shows the other type paths at the list", () => {
    expect(sasaranRalat("jenisSesi")).toBe("jenisSesi");
    expect(sasaranRalat("jenisSesi.1.kunci")).toBe("jenisSesi");
    expect(sasaranRalat("jenisSesi.1.label")).toBe("jenisSesi");
  });

  it("sends an unknown path and `umum` to the top of the form", () => {
    expect(sasaranRalat("umum")).toBe("umum");
    expect(sasaranRalat("tiadaMedanIni")).toBe("umum");
    expect(sasaranRalat("")).toBe("umum");
  });

  it("knows every configured number field", () => {
    for (const nama of Object.values(kumpulanAngka).flat()) expect(sasaranRalat(nama)).toBe(nama);
  });
});

describe("sasaranPertama", () => {
  it("is null without errors", () => {
    expect(sasaranPertama([])).toBeNull();
  });

  it("picks the highest field on the screen, whatever the order of the errors", () => {
    expect(sasaranPertama(ralat("jenisSesi.0.label.ms", "saatKunci", "panjangKod"))).toBe("panjangKod");
    expect(sasaranPertama(ralat("peranJangkaan.1", "grace", "saatDenyut"))).toBe("grace");
  });

  it("puts the whole-form error first", () => {
    expect(sasaranPertama(ralat("panjangKod", "umum"))).toBe("umum");
  });

  it("puts type rows after the roles, in row order, ms before en, and the list last", () => {
    expect(sasaranPertama(ralat("jenisSesi", "jenisSesi.3.label.en", "jenisSesi.3.label.ms"))).toBe(
      "jenisSesi.3.label.ms",
    );
    expect(sasaranPertama(ralat("jenisSesi.10.label.ms", "jenisSesi.2.label.en"))).toBe("jenisSesi.2.label.en");
    expect(sasaranPertama(ralat("jenisSesi", "peranJangkaan"))).toBe("peranJangkaan");
    expect(sasaranPertama(ralat("jenisSesi"))).toBe("jenisSesi");
  });
});
