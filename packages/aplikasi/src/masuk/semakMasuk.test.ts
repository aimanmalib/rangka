// packages/aplikasi/src/masuk/semakMasuk.test.ts
import { describe, expect, it } from "vitest";
import { semakMasuk } from "./semakMasuk";

describe("semakMasuk", () => {
  it("returns both errors when both fields are empty", () => {
    const result = semakMasuk("", "");
    expect(result).toEqual({
      emel: "ralatEmelKosong",
      kataLaluan: "ralatKataLaluanKosong",
    });
  });

  it("returns ralatEmelKosong when email is empty after trimming", () => {
    const result = semakMasuk("   ", "kataLaluan123");
    expect(result).toEqual({
      emel: "ralatEmelKosong",
    });
  });

  it("returns ralatEmelBentuk when email does not match pattern", () => {
    const result = semakMasuk("a@b", "kataLaluan123");
    expect(result).toEqual({
      emel: "ralatEmelBentuk",
    });
  });

  it("returns ralatEmelBentuk for email without @", () => {
    const result = semakMasuk("notanemail", "kataLaluan123");
    expect(result).toEqual({
      emel: "ralatEmelBentuk",
    });
  });

  it("returns ralatEmelBentuk for email without domain extension", () => {
    const result = semakMasuk("user@domain", "kataLaluan123");
    expect(result).toEqual({
      emel: "ralatEmelBentuk",
    });
  });

  it("returns ralatKataLaluanKosong when password is empty", () => {
    const result = semakMasuk("user@domain.com", "");
    expect(result).toEqual({
      kataLaluan: "ralatKataLaluanKosong",
    });
  });

  it("returns empty object for valid email and password", () => {
    const result = semakMasuk("user@domain.com", "password123");
    expect(result).toEqual({});
  });

  it("accepts valid email with complex domain", () => {
    const result = semakMasuk("nama@sekolah.edu.my", "kataLaluan");
    expect(result).toEqual({});
  });

  it("accepts email with numbers and special chars in local part", () => {
    const result = semakMasuk("user.name+123@domain.co.uk", "pass");
    expect(result).toEqual({});
  });

  it("trims whitespace from email", () => {
    const result = semakMasuk("  user@domain.com  ", "password");
    expect(result).toEqual({});
  });
});
